import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { PlayChapter, PlayChapterLab } from '../constants/playCatalog';
import { LABS_ADMIN_ONLY, LABS_ADMIN_ONLY_MSG } from '../constants/accessLock';
import { MINORS_PATH } from '../constants/minors';
import { useAppState } from '../context/AppStateContext';
import { getCurrentUser, isAdminUser } from '../services/authApi';
import type { ChallengePublic } from '../types/domain';
import { earlierCodeLabSteps, unfinishedCodeLabSteps } from '../constants/codeLabCarryChains';
import { displayChallengeTitle } from '../utils/challengeTitle';
import { IconCoins, IconLock } from './ChromeIcons';
import LabLockButton from './LabLockButton';
import { StatusBookIcon } from './TrackStatusIcons';

export interface ChapterReadingLink {
  href: string;
  title: string;
}

function isPlaceholderLab(
  lab: PlayChapterLab,
): lab is Extract<PlayChapterLab, { placeholder: true }> {
  return 'placeholder' in lab && lab.placeholder === true;
}

function isMinorLab(
  lab: PlayChapterLab,
): lab is Extract<PlayChapterLab, { minorId: string; chapterId: string }> {
  return 'minorId' in lab && 'chapterId' in lab;
}

function labTitle(lab: PlayChapterLab, challenge: ChallengePublic | null): string {
  if (isPlaceholderLab(lab) || isMinorLab(lab)) return lab.title;
  return displayChallengeTitle(lab.challengeId, challenge?.title);
}

function labTokens(challenge: ChallengePublic | null): number {
  if (typeof challenge?.tokens === 'number' && Number.isFinite(challenge.tokens)) {
    return challenge.tokens;
  }
  return 10;
}

function minorHref(lab: Extract<PlayChapterLab, { minorId: string; chapterId: string }>): string {
  const base = `${MINORS_PATH}/${lab.minorId}/${lab.chapterId}?lang=go`;
  return lab.taskId ? `${base}&task=${encodeURIComponent(lab.taskId)}` : base;
}

interface PlayChapterShelfProps {
  chapters: PlayChapter[];
  byId: Map<string, ChallengePublic>;
  search: string;
  onSelectChallenge: (challenge: ChallengePublic) => void | Promise<void>;
  /** @deprecated Visibility letters no longer show on chapter rows. */
  showVisibilityMarks?: boolean;
  readingFor?: (chapter: PlayChapter) => ChapterReadingLink | null;
}

export default function PlayChapterShelf({
  chapters,
  byId,
  search,
  onSelectChallenge,
  readingFor,
}: PlayChapterShelfProps): JSX.Element {
  const navigate = useNavigate();
  const { currentUser } = useAppState();
  const labsAdminLocked = LABS_ADMIN_ONLY && !isAdminUser(currentUser) && !isAdminUser(getCurrentUser());
  const q = search.trim().toLowerCase();
  const solvedIds = useMemo(() => {
    const ids = new Set<string>();
    for (const entry of byId.values()) {
      if (entry.solved) ids.add(entry.id);
    }
    return ids;
  }, [byId]);

  const chapterViews = useMemo(() => {
    let index = 1;
    return chapters.map((chapter) => {
      const reading = readingFor?.(chapter) ?? null;
      const labs = chapter.labs.map((lab) => {
        if (isMinorLab(lab)) {
          const row = {
            key: `${lab.minorId}/${lab.chapterId}/${lab.taskId || lab.title}`,
            index,
            title: lab.title,
            challenge: null as ChallengePublic | null,
            placeholder: false,
            minorHref: minorHref(lab),
          };
          index += 1;
          return row;
        }
        const row = isPlaceholderLab(lab)
          ? {
              key: `${chapter.id}:${lab.title}`,
              index,
              title: lab.title,
              challenge: null as ChallengePublic | null,
              placeholder: true,
              minorHref: null as string | null,
            }
          : {
              key: lab.challengeId,
              index,
              title: labTitle(lab, byId.get(lab.challengeId) || null),
              challenge: byId.get(lab.challengeId) || null,
              placeholder: false,
              minorHref: null as string | null,
            };
        index += 1;
        return row;
      });
      const filtered = q
        ? labs.filter((lab) => {
            const hay = [
              String(lab.index),
              lab.title,
              chapter.title,
              chapter.kicker,
              reading?.title,
              lab.challenge?.id,
              lab.minorHref,
              ...(lab.challenge?.tags || []),
            ]
              .filter(Boolean)
              .join(' ')
              .toLowerCase();
            return hay.includes(q);
          })
        : labs;
      return { chapter, reading, labs: filtered, labCount: labs.length };
    });
  }, [chapters, byId, q, readingFor]);

  const visible = chapterViews.filter((c) => c.labs.length > 0);
  if (visible.length === 0) {
    return <div className="play-problems-empty">No labs match these filters.</div>;
  }

  return (
    <section className="play-chapter-shelf" aria-label="Spark chapters">
      <div className="play-chapter-grid">
        {visible.map(({ chapter, reading, labs, labCount }) => (
          <article key={chapter.id} className="play-chapter-card">
            <header className="play-chapter-card-head">
              <span className="play-chapter-kicker">{chapter.kicker}</span>
              <div className="play-chapter-title-row">
                <h3 className="play-chapter-title">{chapter.title}</h3>
                {reading ? (
                  <Link
                    className="play-chapter-read"
                    to={reading.href}
                    aria-label={reading.title}
                    title={reading.title}
                  >
                    <StatusBookIcon className="play-chapter-read-icon" title="" />
                  </Link>
                ) : null}
              </div>
              <p className="play-chapter-meta">
                {labCount} lab{labCount === 1 ? '' : 's'}
                {reading ? ' · 1 reading' : ''}
              </p>
            </header>
            <ol className="play-chapter-labs">
              {labs.map((lab) => {
                const challenge = lab.challenge;
                const isMinor = Boolean(lab.minorHref);
                /* Pack labs open the brief even when not finalized (Start stays gated). */
                const billingLocked = Boolean(challenge?.locked);
                const locked = labsAdminLocked || (!isMinor && (billingLocked || lab.placeholder || !challenge));
                const openable = !locked && (
                  isMinor || (Boolean(challenge) && !challenge?.locked && !lab.placeholder)
                );
                const solved = Boolean(challenge?.solved);
                const tokens = labTokens(challenge);
                const earlier = challenge ? earlierCodeLabSteps(challenge.id) : [];
                const pending = challenge ? unfinishedCodeLabSteps(challenge.id, solvedIds) : [];

                return (
                  <li key={lab.key}>
                    <button
                      type="button"
                      className={`play-chapter-lab${openable ? '' : ' is-disabled'}${locked ? ' is-locked' : ''}${solved ? ' is-solved' : ''}`}
                      disabled={!openable}
                      title={
                        labsAdminLocked
                          ? LABS_ADMIN_ONLY_MSG
                          : isMinor
                          ? 'Open in coding workspace'
                          : lab.placeholder || !challenge
                            ? 'Lab description coming soon'
                              : challenge.locked
                              ? 'Subscribe to unlock this lab'
                              : !challenge.finalized
                                ? 'Open the brief — live cluster start comes later'
                                : undefined
                      }
                      onClick={() => {
                        if (!openable) return;
                        if (lab.minorHref) {
                          navigate(lab.minorHref);
                          return;
                        }
                        if (challenge) void onSelectChallenge(challenge);
                      }}
                    >
                      {[
                        <span key="index" className="play-chapter-lab-index" aria-hidden>
                          {lab.index}
                        </span>,
                        <span key="title" className="play-chapter-lab-title">
                          <span className="play-chapter-lab-title-text" title={lab.title}>
                            {lab.title}
                          </span>
                          {locked && !labsAdminLocked ? (
                            <span className="play-chapter-lab-lock" aria-label="Locked">
                              <IconLock size={13} />
                            </span>
                          ) : null}
                        </span>,
                        <span key="meta" className="play-chapter-lab-meta">
                          {earlier.length > 0 ? (
                            <span
                              className={`play-chapter-seq${pending.length > 0 ? ' is-pending' : ' is-clear'}`}
                              title="Sequential"
                              aria-label="Sequential"
                            >
                              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                                <path
                                  d="M8 1.25v13.5"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="1.4"
                                  strokeLinecap="round"
                                />
                                <circle cx="8" cy="8" r="2.15" fill="currentColor" />
                              </svg>
                            </span>
                          ) : null}
                          {labsAdminLocked ? (
                            <LabLockButton />
                          ) : challenge ? (
                            <span className="play-problem-tokens" title={`${tokens} tokens`}>
                              <span className="play-problem-tokens-coin">
                                <IconCoins size={14} />
                              </span>
                              {tokens}
                            </span>
                          ) : (
                            <span className="play-problem-tokens play-problem-tokens--empty" aria-hidden>
                              —
                            </span>
                          )}
                        </span>,
                      ]}
                    </button>
                  </li>
                );
              })}
            </ol>
          </article>
        ))}
      </div>
    </section>
  );
}
