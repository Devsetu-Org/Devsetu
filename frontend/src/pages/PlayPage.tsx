import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAppState } from '../context/AppStateContext';
import SandboxWorkspace from '../components/SandboxWorkspace';
import SparkPlatformWorkspace, {
  isSparkPlatformChallenge,
} from '../components/SparkPlatformWorkspace';
import BoardWorkspace, { isBoardChallenge } from '../components/BoardWorkspace';
import K8sLabWorkspace, {
  boxMachineLabel,
  isBoxChallenge,
  isKubernetesChallenge,
} from '../components/K8sLabWorkspace';
import {
  LeaderboardIcon,
  RoadmapIcon,
  StatusBookIcon,
} from '../components/TrackStatusIcons';
import TrackLeaderboardModal from '../components/TrackLeaderboardModal';
import MonthlyPaperCard, { MonthlyPaperBanner } from '../components/MonthlyPaperCard';
import PlatformLeaderboardCard from '../components/PlatformLeaderboardCard';
import TrackRoadmapModal from '../components/TrackRoadmapModal';
import PlayChapterShelf from '../components/PlayChapterShelf';
import DevsetuLoader from '../components/DevsetuLoader';
import { buildPanelRoadmapNodes } from '../lib/trackRoadmapNodes';
import { IconCoins, IconLock } from '../components/ChromeIcons';
import {
  PLAY_DOMAINS,
  getPlayDomain,
  getPlayPanel,
  isPlayDomainId,
  isPublishedPlayDomain,
  listPlayCatalogEntries,
  looksLikePlaySessionId,
  openShelfLabCount,
  playCatalogPath,
  type PlayDomain,
  type PlayDomainId,
  type PlayPanel,
} from '../constants/playCatalog';
import { WHITEBOARD_ENABLED, WHITEBOARD_PATH } from '../constants/whiteboard';
import type { K8sTrackItem } from '../constants/k8sReadings';
import { readingTrackForPanel } from '../constants/readingTracks';
import type { ChallengePublic } from '../types/domain';
import { isAdminUser, isPilotUser, getCurrentUser } from '../services/authApi';
import { ACCESS_LOCKED, ACCESS_LOCKED_OPEN_MSG, LABS_ADMIN_ONLY, LABS_ADMIN_ONLY_MSG } from '../constants/accessLock';
import LabLockButton from '../components/LabLockButton';
import { visibilityMark } from '../constants/roles';
import ProjectLabWorkspace from '../components/ProjectLabWorkspace';
import CodeLabWorkspace, { isCodeLabChallenge } from '../components/CodeLabWorkspace';
import { isProjectChallenge } from '../utils/projectLabContent';
import { displayChallengeTitle } from '../utils/challengeTitle';

function panelLabCount(panel: PlayPanel): number {
  return openShelfLabCount(panel);
}

/** Chapter shelf panels are browsable even when every lab is still a placeholder. */
function panelHasChapterShelf(panel: PlayPanel): boolean {
  return Boolean(panel.chapters?.length);
}

/** Same trail as a project page: Tracks / DevOps Engineer / Linux. */
function TrackCrumb({
  domain,
  panel,
}: {
  domain: PlayDomain;
  panel?: PlayPanel | null;
}): JSX.Element {
  return (
    <p className="play-papers-crumb">
      <Link to="/track">Tracks</Link>
      <span aria-hidden> / </span>
      {panel ? (
        <>
          <Link to={playCatalogPath(domain.id)}>{domain.label}</Link>
          <span aria-hidden> / </span>
          <span>{panel.label}</span>
        </>
      ) : (
        <span>{domain.label}</span>
      )}
    </p>
  );
}

function domainLabCount(domain: PlayDomain): number {
  if (domain.comingSoon) return 0;
  return domain.panels.reduce((n, p) => n + panelLabCount(p), 0);
}

type KindFilter = 'all' | 'blog' | 'lab';

interface LibraryViewProps {
  challenges: ChallengePublic[];
  challengesError: string | null;
  startError: string | null;
  onSelectChallenge: (challenge: ChallengePublic) => void | Promise<void>;
}

/**
 * Lab number from challenge id (source of truth), e.g. k8s-25-… → "25".
 * Prefer id over problemStatement.idLabel so a stale DB/catalog cannot drift
 * from pack folders / solution filenames (*-l25.yaml).
 */
function catalogIdLabel(challenge: ChallengePublic): string {
  const fromK8sId = /^(?:k8s-platform|k8s|linux|docker|kafka|spark|git|db)-0*(\d+)-/i.exec(challenge.id)?.[1];
  if (fromK8sId) return String(Number(fromK8sId)); // "02" → "2", "25" → "25"
  if (/^l1-/i.test(challenge.id)) return '1';
  const ps = challenge.problemStatement;
  const fromPs =
    ps && typeof ps === 'object' && typeof (ps as { idLabel?: unknown }).idLabel === 'string'
      ? (ps as { idLabel: string }).idLabel.trim()
      : '';
  if (fromPs) return fromPs;
  return '—';
}

function labTrackId(challenge: ChallengePublic): string {
  const label = catalogIdLabel(challenge);
  return label === '—' ? '—' : `L${label}`;
}


function LibraryView({ challenges, challengesError, startError, onSelectChallenge }: LibraryViewProps): JSX.Element {
  const navigate = useNavigate();
  const { currentUser } = useAppState();
  const isAdmin = isAdminUser(currentUser) || isAdminUser(getCurrentUser());
  const isPilot = isPilotUser(currentUser) || isPilotUser(getCurrentUser());
  const showVisibilityMarks = isAdmin;
  const params = useParams<{ domainId?: string; panelId?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<KindFilter>('lab');
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [roadmapOpen, setRoadmapOpen] = useState(false);

  const domainId =
    isPlayDomainId(params.domainId) && !getPlayDomain(params.domainId)?.comingSoon
      ? (params.domainId as PlayDomainId)
      : null;
  const domain = getPlayDomain(domainId);
  const panel = getPlayPanel(domain, params.panelId || null);
  const isTracksHub = !domainId;
  const isDomainHub = Boolean(domainId && domain && !panel);
  const readingTrack = readingTrackForPanel(domainId, panel?.id);
  const contentLocked = ACCESS_LOCKED && !isAdmin;
  const labsAdminLocked = LABS_ADMIN_ONLY && !isAdmin && !isPilot;

  useEffect(() => {
    if (params.domainId && !domainId) {
      if (looksLikePlaySessionId(params.domainId)) return;
      navigate('/track', { replace: true });
      return;
    }
    if (domainId && params.panelId && !panel) {
      navigate(playCatalogPath(domainId), { replace: true });
    }
  }, [params.domainId, params.panelId, domainId, panel, navigate]);

  useEffect(() => {
    if (!panel) return;
    const readingsOnly =
      panel.challengeIds.length === 0 &&
      !panel.chapters?.length &&
      Boolean(readingTrackForPanel(domainId, panel.id));
    setKindFilter(readingsOnly ? 'blog' : 'lab');
  }, [panel, domainId]);


  const byId = useMemo(() => {
    const map = new Map<string, ChallengePublic>();
    for (const c of challenges) map.set(c.id, c);
    return map;
  }, [challenges]);

  // Deep-link from readings: /<panel>?start=<challengeId>
  useEffect(() => {
    if (!readingTrack) return;
    const startId = searchParams.get('start');
    if (!startId) return;
    const challenge = byId.get(startId);
    if (!challenge || !challenge.finalized) return;
    const next = new URLSearchParams(searchParams);
    next.delete('start');
    setSearchParams(next, { replace: true });
    void onSelectChallenge(challenge);
  }, [readingTrack, searchParams, setSearchParams, byId, onSelectChallenge]);

  const catalogRows = useMemo(() => {
    return listPlayCatalogEntries()
      .map((entry) => {
        const challenge = byId.get(entry.challengeId);
        if (!challenge) return null;
        if (isBoardChallenge(challenge)) return null;
        return { ...entry, challenge };
      })
      .filter((row): row is NonNullable<typeof row> => Boolean(row));
  }, [byId]);

  const activeTopicId = panel?.id || null;
  const showLabList = Boolean(domainId && panel);
  const roadmapNodes = useMemo(() => {
    if (!panel) return [];
    return buildPanelRoadmapNodes(panel, readingTrack, byId);
  }, [panel, readingTrack, byId]);
  const hasTrackBlogs = Boolean(readingTrack && roadmapNodes.some((n) => n.kind === 'reading'));
  const hasChapterShelf = Boolean(panel?.chapters?.length);
  const showLabsBlogsToggle = Boolean(panel && (!hasChapterShelf || hasTrackBlogs));

  type TrackRow =
    | {
        kind: 'reading';
        key: string;
        trackId: string;
        title: string;
        href: string;
      }
    | {
        kind: 'challenge';
        key: string;
        challenge: ChallengePublic;
        trackId: string;
      };

  const filteredRows = useMemo((): TrackRow[] => {
    if (!showLabList) return [];
    const q = search.trim().toLowerCase();

    if (readingTrack) {
      const items = readingTrack.listTrackItems();
      const rows: TrackRow[] = [];
      for (const item of items) {
        if (item.type === 'reading') {
          if (kindFilter === 'lab') continue;
          const reading = readingTrack.getReading(item.readingId);
          if (!reading) continue;
          if (reading.gatedByChallengeId && !byId.has(reading.gatedByChallengeId)) continue;
          if (q) {
            const hay = [reading.trackId, reading.title, reading.lede, 'blog', 'reading']
              .join(' ')
              .toLowerCase();
            if (!hay.includes(q)) continue;
          }
          rows.push({
            kind: 'reading',
            key: item.id,
            trackId: reading.trackId,
            title: reading.title,
            href: readingTrack.readingPath(reading.slug),
          });
          continue;
        }
        if (kindFilter === 'blog') continue;
        const challenge = byId.get(item.challengeId);
        if (!challenge || isBoardChallenge(challenge)) continue;
        const trackId = labTrackId(challenge);
        if (q) {
          const hay = [
            trackId,
            challenge.title,
            challenge.description,
            challenge.difficulty,
            'lab',
            ...(challenge.tags || []),
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) continue;
        }
        rows.push({
          kind: 'challenge',
          key: item.id,
          challenge,
          trackId,
        });
      }
      return rows;
    }

    if (kindFilter === 'blog') return [];

    const rows: TrackRow[] = [];
    for (const row of catalogRows) {
      if (domainId && row.domainId !== domainId) continue;
      if (activeTopicId && row.panelId !== activeTopicId) continue;
      const trackId = labTrackId(row.challenge);
      if (q) {
        const hay = [
          trackId,
          row.challenge.title,
          row.challenge.description,
          row.challenge.difficulty,
          'lab',
          row.panelLabel,
          ...(row.challenge.tags || []),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) continue;
      }
      rows.push({
        kind: 'challenge',
        key: row.challenge.id,
        challenge: row.challenge,
        trackId,
      });
    }
    return rows;
  }, [
    catalogRows,
    domainId,
    activeTopicId,
    kindFilter,
    search,
    showLabList,
    readingTrack,
    byId,
  ]);

  const availableInPanel = useMemo(() => {
    if (!showLabList || !domainId || !activeTopicId) return 0;
    if (readingTrack) {
      return readingTrack.listTrackItems().filter((item: K8sTrackItem) => {
        if (item.type === 'reading') {
          const gate = readingTrack.getReading(item.readingId)?.gatedByChallengeId;
          return !gate || byId.has(gate);
        }
        return byId.has(item.challengeId);
      }).length;
    }
    return catalogRows.filter(
      (row) => row.domainId === domainId && row.panelId === activeTopicId,
    ).length;
  }, [catalogRows, domainId, activeTopicId, showLabList, readingTrack, byId]);

  return (
    <div className="app-page play-problems-page play-problems-page--fixed">
      {challengesError && <div className="alert app-page-alert">{challengesError}</div>}
      {startError && <div className="alert app-page-alert">Failed to start: {startError}</div>}

      <h1 className="sr-only">Play</h1>

      <div className="play-problems-layout">
        <aside
          className="play-problems-sidebar"
          aria-label={WHITEBOARD_ENABLED && isAdmin ? 'Paper of the Month, Whiteboard and leaderboard' : 'Paper of the Month and leaderboard'}
        >
          <MonthlyPaperCard />
          {WHITEBOARD_ENABLED && isAdmin && (
            <Link to={WHITEBOARD_PATH} className="play-sidebar-card play-sidebar-papers play-sidebar-board">
              <strong>Whiteboard</strong>
              <p>Data systems theory: replication, consensus, transactions and more. No cluster.</p>
              <span className="play-sidebar-papers-cta">
                Browse boards
                <span aria-hidden>→</span>
              </span>
            </Link>
          )}
          <PlatformLeaderboardCard />
        </aside>

        <main className="play-problems-main">
          <MonthlyPaperBanner />
          {isTracksHub && (
            <section className="play-hub" aria-label="Tracks">
              <header className="play-hub-header">
                <p className="play-problems-kicker">Tracks</p>
                <h2 className="play-hub-title">Pick a track</h2>
                <p className="play-hub-lead">
                  Browse labs by role track — open a category, then a technology shelf.
                </p>
              </header>
              <div className="play-paper-section-grid" aria-label="Track categories">
                {PLAY_DOMAINS.map((d) => {
                  const count = domainLabCount(d);
                  const published = isPublishedPlayDomain(d.id);
                  // Chapter-shelf domains (e.g. Distributed Systems) are browsable
                  // before any pack challengeIds exist — same rule as panel tiles.
                  const hasShelf = d.panels.some(panelHasChapterShelf);
                  const empty = published && (d.panels.length === 0 || (count === 0 && !hasShelf));
                  if (empty) {
                    return (
                      <div
                        key={d.id}
                        className="play-paper-section-card play-paper-tile--soon"
                        title="Coming soon"
                      >
                        <span className="play-paper-section-kicker">Soon</span>
                        <strong className="play-paper-section-title">{d.label}</strong>
                        <p className="play-paper-section-blurb">{d.blurb}</p>
                      </div>
                    );
                  }
                  return (
                    <Link
                      key={d.id}
                      to={playCatalogPath(d.id)}
                      className="play-paper-section-card"
                    >
                      <span className="play-paper-section-kicker">
                        {published ? `${count} lab${count === 1 ? '' : 's'}` : 'Coming soon'}
                      </span>
                      <strong className="play-paper-section-title">{d.label}</strong>
                      <p className="play-paper-section-blurb">{d.blurb}</p>
                      <span className="play-paper-section-cta">
                        {published ? 'Start here' : 'Coming soon'}
                        <span aria-hidden>→</span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {isDomainHub && domain && (
            <section className="play-hub" aria-label={`${domain.label} shelves`}>
              <header className="play-hub-header">
                <TrackCrumb domain={domain} />
                <h2 className="play-hub-title">{domain.label}</h2>
                <p className="play-hub-lead">{domain.blurb}</p>
              </header>
              <div
                className={[
                  'play-paper-section-grid',
                  domain.id === 'devops-engineer' ? 'play-paper-section-grid--even' : '',
                  domain.id === 'software-engineer' ? 'play-paper-section-grid--path-3' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                aria-label={`${domain.label} categories`}
              >
                {domain.panels.map((p) => {
                  const count = panelLabCount(p);
                  const chapterCount = p.chapters?.length ?? 0;
                  const readingCount =
                    readingTrackForPanel(domain.id, p.id)
                      ?.listTrackItems()
                      .filter((item) => item.type === 'reading').length ?? 0;
                  const isSoon =
                    Boolean(p.comingSoon) ||
                    (count === 0 && readingCount === 0 && !panelHasChapterShelf(p));
                  const labMeta =
                    count > 0
                      ? `${count} lab${count === 1 ? '' : 's'}`
                      : chapterCount > 0
                        ? `${chapterCount} chapter${chapterCount === 1 ? '' : 's'}`
                        : readingCount > 0
                          ? `${readingCount} reading${readingCount === 1 ? '' : 's'}`
                          : null;
                  const pathMeta = p.stepLabel || null;
                  const kicker = isSoon
                    ? [pathMeta, 'Soon'].filter(Boolean).join(' · ')
                    : [pathMeta, labMeta].filter(Boolean).join(' · ') || 'Open';

                  if (isSoon) {
                    return (
                      <div
                        key={p.id}
                        className="play-paper-section-card play-paper-tile--soon"
                        title="Coming soon"
                      >
                        <span className="play-paper-section-kicker">{kicker}</span>
                        <strong className="play-paper-section-title">{p.label}</strong>
                        <p className="play-paper-section-blurb">{p.blurb}</p>
                      </div>
                    );
                  }
                  if (domain.id === 'devops-engineer') {
                    return (
                      <Link
                        key={p.id}
                        to={playCatalogPath(domain.id, p.id)}
                        className="playground-tile"
                      >
                        <strong className="playground-tile-title">{p.label}</strong>
                        {p.subtitle && <p className="project-tile-subtitle">{p.subtitle}</p>}
                        <p className="playground-tile-blurb">{p.tileBlurb ?? p.blurb}</p>
                        <span className="playground-tile-cta">
                          Start {p.label} here
                          <span aria-hidden>→</span>
                        </span>
                      </Link>
                    );
                  }
                  return (
                    <Link
                      key={p.id}
                      to={playCatalogPath(domain.id, p.id)}
                      className="play-paper-section-card"
                    >
                      <span className="play-paper-section-kicker">{kicker}</span>
                      <strong className="play-paper-section-title">{p.label}</strong>
                      <p className="play-paper-section-blurb">{p.blurb}</p>
                      <span className="play-paper-section-cta">
                        Start {p.label} here
                        <span aria-hidden>→</span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {showLabList && domain && panel && (
            <>
              <header className="play-hub-header">
                <TrackCrumb domain={domain} panel={panel} />
                <h2 className="play-hub-title">{panel.label}</h2>
                {panel.subtitle ? (
                  <p className="project-detail-subtitle">{panel.subtitle}</p>
                ) : null}
                <p className="play-hub-lead">{panel.blurb}</p>
              </header>
              <TrackLeaderboardModal
                open={leaderboardOpen}
                trackLabel={panel.label}
                challengeIds={panel.challengeIds}
                fullPath={`${playCatalogPath(domain.id, panel.id)}/leaderboard`}
                onClose={() => setLeaderboardOpen(false)}
              />
              <TrackRoadmapModal
                open={roadmapOpen}
                trackLabel={panel.label}
                nodes={roadmapNodes}
                onClose={() => setRoadmapOpen(false)}
                onSelectLab={onSelectChallenge}
              />
              <section className="play-problems-toolbar" aria-label={`${panel.label} tools`}>
                <label className="play-search">
                  <span className="sr-only">Search track</span>
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={
                      kindFilter === 'blog'
                        ? 'Search blogs…'
                        : hasChapterShelf
                          ? 'Search chapters…'
                          : 'Search track…'
                    }
                  />
                </label>
                {showLabsBlogsToggle && (
                  <div className="play-kind-toggle" role="group" aria-label="Kind">
                    <button
                      type="button"
                      className={`play-kind-toggle-btn${kindFilter === 'lab' ? ' is-active' : ''}`}
                      aria-pressed={kindFilter === 'lab'}
                      onClick={() => setKindFilter('lab')}
                    >
                      Labs
                    </button>
                    <button
                      type="button"
                      className={`play-kind-toggle-btn${kindFilter === 'blog' ? ' is-active' : ''}`}
                      aria-pressed={kindFilter === 'blog'}
                      disabled={!hasTrackBlogs && hasChapterShelf}
                      onClick={() => setKindFilter('blog')}
                    >
                      Blogs
                    </button>
                  </div>
                )}
                {roadmapNodes.length > 0 && (
                  <button
                    type="button"
                    className="play-hub-action play-hub-action--roadmap"
                    aria-label={`${panel.label} roadmap`}
                    onClick={() => setRoadmapOpen(true)}
                  >
                    <RoadmapIcon className="play-hub-action-icon" title="" />
                    <span>Roadmap</span>
                  </button>
                )}
                {panel.challengeIds.length > 0 && (
                  <button
                    type="button"
                    className="play-hub-action play-hub-action--leaderboard play-hub-action--icon"
                    aria-label={`${panel.label} leaderboard`}
                    title="Leaderboard"
                    onClick={() => setLeaderboardOpen(true)}
                  >
                    <LeaderboardIcon className="play-hub-action-icon" title="" />
                  </button>
                )}
              </section>

              {kindFilter === 'blog' ? (
                <section className="play-track-blogs" aria-label={`${panel.label} blogs`}>
                  {(() => {
                    const q = search.trim().toLowerCase();
                    const blogs = roadmapNodes.filter(
                      (n): n is Extract<typeof n, { kind: 'reading' }> => {
                        if (n.kind !== 'reading') return false;
                        if (!q) return true;
                        const hay = [n.trackId, n.title, 'blog', 'reading'].join(' ').toLowerCase();
                        return hay.includes(q);
                      },
                    );
                    if (blogs.length === 0) {
                      return (
                        <div className="play-problems-empty">
                          {hasTrackBlogs
                            ? 'No blogs match these filters.'
                            : 'No blogs loaded for this track yet.'}
                        </div>
                      );
                    }
                    return (
                      <ol className="track-roadmap-list play-track-blogs-list">
                        {blogs.map((node) => (
                          <li key={node.key} className="track-roadmap-stop">
                            <button
                              type="button"
                              className={`track-roadmap-item track-roadmap-item--blog${contentLocked ? ' is-locked' : ''}`}
                              aria-label={`${node.trackId} ${node.title}, Blog`}
                              title={contentLocked ? ACCESS_LOCKED_OPEN_MSG : undefined}
                              onClick={() => {
                                if (contentLocked) return;
                                navigate(node.href);
                              }}
                            >
                              <span className="track-roadmap-dot" aria-hidden />
                              <span className="track-roadmap-id">{node.trackId}</span>
                              <span className="track-roadmap-title">{node.title}</span>
                              <span className="track-roadmap-meta">Blog</span>
                            </button>
                          </li>
                        ))}
                      </ol>
                    );
                  })()}
                </section>
              ) : panel.chapters?.length ? (
                <PlayChapterShelf
                  chapters={panel.chapters}
                  byId={byId}
                  search={search}
                  onSelectChallenge={onSelectChallenge}
                />
              ) : (
                <section className="play-problems-table-wrap" aria-label={`${panel.label} track`}>
                  <div className="play-problems-table-head">
                    <span>ID</span>
                    <span>Title</span>
                    <span className="play-problems-col-tokens" aria-hidden="true" />
                  </div>
                  {filteredRows.length === 0 ? (
                    <div className="play-problems-empty">
                      {availableInPanel === 0
                        ? 'No items loaded for this shelf yet.'
                        : 'No items match these filters.'}
                    </div>
                  ) : (
                    <ul className="play-problems-table">
                      {filteredRows.map((row) => {
                        if (row.kind === 'reading') {
                          return (
                            <li key={row.key}>
                              <button
                                type="button"
                                className={`play-problem-row play-problem-row--reading${contentLocked ? ' is-locked' : ''}`}
                                title={contentLocked ? ACCESS_LOCKED_OPEN_MSG : undefined}
                                onClick={() => {
                                  if (contentLocked) return;
                                  navigate(row.href);
                                }}
                              >
                                <span className="play-problem-id" title={row.trackId}>
                                  {row.trackId}
                                </span>
                                <span className="play-problem-title">
                                  {row.title}
                                  {contentLocked ? (
                                    <span className="play-problem-lock" aria-label="Locked">
                                      <IconLock size={13} />
                                    </span>
                                  ) : null}
                                </span>
                                <span className="play-problem-meta" aria-label="Blog">
                                  <StatusBookIcon className="play-problem-status-icon play-problem-meta-book" />
                                </span>
                              </button>
                            </li>
                          );
                        }

                        const { challenge, trackId } = row;
                        const playable = Boolean(challenge.finalized);
                        const solved = Boolean(challenge.solved);
                        const locked = labsAdminLocked || Boolean(challenge.locked);
                        const vis = visibilityMark(challenge.visibleTo);
                        const tokens =
                          typeof challenge.tokens === 'number' && Number.isFinite(challenge.tokens)
                            ? challenge.tokens
                            : 10;
                        return (
                          <li key={row.key}>
                            <button
                              type="button"
                              className={`play-problem-row play-problem-row--lab${playable && !locked ? '' : ' disabled'}${solved ? ' is-solved' : ''}${locked ? ' is-locked' : ''}`}
                              disabled={!playable || locked}
                              title={
                                locked
                                  ? (labsAdminLocked || ACCESS_LOCKED ? LABS_ADMIN_ONLY_MSG : 'Subscribe to unlock this lab')
                                  : undefined
                              }
                              onClick={() => {
                                if (playable && !locked) void onSelectChallenge(challenge);
                              }}
                            >
                              <span className="play-problem-id" title={challenge.id}>
                                {trackId}
                              </span>
                              <span className="play-problem-title">
                                {displayChallengeTitle(challenge.id, challenge.title)}
                                {locked && !labsAdminLocked ? (
                                  <span className="play-problem-lock" aria-label="Locked">
                                    <IconLock size={13} />
                                  </span>
                                ) : null}
                              </span>
                              <span
                                className={`play-problem-meta${showVisibilityMarks ? ' play-problem-meta--staff' : ''}`}
                              >
                                {showVisibilityMarks ? (
                                  <span
                                    className={`play-visibility-badge play-visibility-badge--${vis.key}`}
                                    title={vis.label}
                                    aria-label={vis.label}
                                  >
                                    {vis.letter}
                                  </span>
                                ) : null}
                                {labsAdminLocked ? (
                                  <LabLockButton />
                                ) : challenge.k8sPlatform?.practice ? null : (
                                  <span className="play-problem-tokens" title={`${tokens} tokens`}>
                                    <span className="play-problem-tokens-coin">
                                      <IconCoins size={14} />
                                    </span>
                                    {tokens}
                                  </span>
                                )}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function PlayPage(): JSX.Element {
  const {
    authMode,
    playState,
    challenges,
    challengesError,
    startError,
    activeSession,
    activeChallenge,
    endResult,
    onSelectChallenge,
    onBackToLibrary,
    onEnd,
    ending,
    onRequestLogin,
  } = useAppState();
  const params = useParams<{ domainId?: string; panelId?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const labId = searchParams.get('lab');
  const trackClosed = isPlayDomainId(params.domainId) && !isPublishedPlayDomain(params.domainId);
  const restoringSession =
    playState === 'library' &&
    Boolean(params.domainId) &&
    !params.panelId &&
    looksLikePlaySessionId(params.domainId);

  useEffect(() => {
    if (!trackClosed || !labId) return;
    navigate(window.location.pathname, { replace: true });
  }, [trackClosed, labId, navigate]);

  // Guest deep-link (?lab=): never park on a forever "Reopening" spinner — ask to sign in.
  useEffect(() => {
    if (!labId || authMode !== 'unauthenticated') return;
    const returnTo = `${window.location.pathname}${window.location.search}`;
    onRequestLogin(returnTo, {
      title: 'Sign in to open this lab',
      body: 'Your problem statement will restore right after you sign in.',
    });
  }, [labId, authMode, onRequestLogin]);

  // Signed-in but the lab id is not in the catalog: drop ?lab= so we do not spin forever.
  // Unfinalized labs still restore — the shelf opens their brief.
  useEffect(() => {
    if (!labId || authMode !== 'interviewer') return;
    if (playState !== 'library') return;
    if (challenges.length === 0 && !challengesError) return; // still fetching
    const challenge = challenges.find((c) => c.id === labId);
    if (challenge) return;
    navigate(`${window.location.pathname}`, { replace: true });
  }, [labId, authMode, playState, challenges, challengesError, navigate]);

  // Safety net: if ?lab= restore never leaves the shelf (blocked open, aborted
  // attempt, etc.), drop the query after a few seconds instead of spinning forever.
  useEffect(() => {
    if (!labId || authMode !== 'interviewer') return;
    if (playState !== 'library') return;
    if (challenges.length === 0 && !challengesError) return;
    const challenge = challenges.find((c) => c.id === labId);
    if (!challenge) return;
    const timer = window.setTimeout(() => {
      navigate(window.location.pathname, { replace: true });
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [labId, authMode, playState, challenges, challengesError, navigate]);

  const challengesReady = challenges.length > 0 || Boolean(challengesError);
  const labInCatalog = Boolean(labId && challenges.some((c) => c.id === labId));
  // Only show the reopen splash while signed in and restore can actually run.
  // startError means open was refused — show the shelf, not a forever spinner.
  const reopeningLab =
    !trackClosed
    && authMode === 'interviewer'
    && Boolean(labId)
    && !startError
    && (playState === 'library' || (playState === 'active' && !activeSession))
    && (!challengesReady || labInCatalog);

  if (reopeningLab || restoringSession || playState === 'loading') {
    const spark = isSparkPlatformChallenge(activeChallenge);
    const board = isBoardChallenge(activeChallenge);
    const k8s = isKubernetesChallenge(activeChallenge);
    let message = 'Loading…';
    let detail: string | undefined;
    if (reopeningLab) {
      message = activeChallenge?.title
        ? `Opening ${activeChallenge.title}`
        : 'Reopening lab';
      detail = 'Restoring the problem statement.';
    } else if (board) {
      message = `Opening ${activeChallenge?.title || 'board'}`;
      detail = 'No cluster — fill the empty blocks from Unused.';
    } else if (isBoxChallenge(activeChallenge)) {
      message = `Opening ${boxMachineLabel(activeChallenge)} lab`;
      detail = 'Booting a fresh machine for you.';
    } else if (k8s) {
      message = `Opening ${activeChallenge?.title || 'Kubernetes lab'}`;
      detail = 'Preparing your namespace on the shared cluster.';
    } else if (spark) {
      message = `Opening ${activeChallenge?.title || 'Spark workspace'}`;
      detail = 'Shared cluster session — no Docker sandbox to build.';
    } else if (restoringSession) {
      message = 'Restoring session';
    } else {
      message = activeChallenge?.title
        ? `Spinning up ${activeChallenge.title}`
        : 'Spinning up sandbox';
      detail = 'This can take 30–60 seconds the first time while Docker images build.';
    }
    return <DevsetuLoader message={message} detail={detail} />;
  }

  if (playState === 'library') {
    return (
      <div className="play-library-shell">
        <LibraryView
          challenges={challenges}
          challengesError={challengesError}
          startError={startError}
          onSelectChallenge={onSelectChallenge}
        />
      </div>
    );
  }

  if (playState === 'active' && activeSession) {
    if (isBoardChallenge(activeChallenge) || activeSession.runtime === 'board') {
      return (
        <BoardWorkspace
          challenge={activeChallenge}
          session={activeSession}
        />
      );
    }
    if (isProjectChallenge(activeChallenge) || activeSession.runtime === 'project') {
      return (
        <ProjectLabWorkspace
          challenge={activeChallenge}
          session={activeSession}
        />
      );
    }
    if (isCodeLabChallenge(activeChallenge) || activeSession.runtime === 'code-lab') {
      return (
        <CodeLabWorkspace
          challenge={activeChallenge}
          session={activeSession}
        />
      );
    }
    if (isKubernetesChallenge(activeChallenge) || activeSession.runtime === 'kubernetes') {
      return (
        <K8sLabWorkspace
          challenge={activeChallenge}
          session={activeSession}
          onClose={onEnd}
        />
      );
    }
    if (isSparkPlatformChallenge(activeChallenge) || activeSession.runtime === 'spark-platform') {
      return (
        <SparkPlatformWorkspace
          challenge={activeChallenge}
          session={activeSession}
        />
      );
    }
    return (
      <SandboxWorkspace
        challenge={activeChallenge}
        session={activeSession}
        onClose={onEnd}
        closing={ending}
      />
    );
  }

  if (playState === 'ended' && endResult) {
    const spark = activeSession?.runtime === 'spark-platform';
    const board = activeSession?.runtime === 'board';
    return (
      <div className="app-page app-page-centered">
        <div className="score-card app-surface-card">
          <h2>Session ended</h2>
          <p style={{ color: 'var(--text-dim)', fontSize: 13, margin: '0 0 20px' }}>
            {board
              ? 'Board session closed. Open it again from Whiteboard to keep placing widgets.'
              : spark
              ? 'Platform session closed. Evaluate the candidate from job outputs and your notes.'
              : 'The sandbox has been torn down. Evaluate the candidate from your notes.'}
          </p>
          <button type="button" onClick={onBackToLibrary}>
            {board ? 'Back to Whiteboard' : 'Back to library'}
          </button>
        </div>
      </div>
    );
  }

  return <DevsetuLoader message="Loading…" />;
}
