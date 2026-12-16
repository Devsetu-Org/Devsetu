import { isBoardChallenge } from '../components/BoardWorkspace';
import type { ReadingTrack } from '../constants/readingTracks';
import type { PlayPanel } from '../constants/playCatalog';
import type { ChallengePublic } from '../types/domain';
import { displayChallengeTitle } from '../utils/challengeTitle';

export type TrackRoadmapNode =
  | {
      kind: 'reading';
      key: string;
      trackId: string;
      title: string;
      href: string;
    }
  | {
      kind: 'lab';
      key: string;
      trackId: string;
      title: string;
      challenge: ChallengePublic;
      playable: boolean;
      solved: boolean;
    };

function catalogIdLabel(challenge: ChallengePublic): string {
  const fromId = /^(?:k8s|linux|docker|kafka|spark|git|db|ds|de)-.*?0*(\d+)-/i.exec(challenge.id)?.[1]
    || /^(?:.*?)-0*(\d+)-/i.exec(challenge.id)?.[1];
  if (fromId) return String(Number(fromId));
  if (/^l1-/i.test(challenge.id)) return '1';
  const ps = challenge.problemStatement;
  const fromPs =
    ps && typeof ps === 'object' && typeof (ps as { idLabel?: unknown }).idLabel === 'string'
      ? (ps as { idLabel: string }).idLabel.trim()
      : '';
  if (fromPs) return fromPs;
  return '—';
}

/**
 * Same 1-based row numbers as the chapter shelf. HTTP pack ids are not in
 * that order (`api-00`, `api-f1`, `api-02`, `api-06`), and prefixing `L` onto
 * an idLabel like `F1` produced `LF1`.
 */
function chapterShelfIndex(panel: PlayPanel): Map<string, number> {
  const indexById = new Map<string, number>();
  let index = 1;
  for (const chapter of panel.chapters ?? []) {
    for (const lab of chapter.labs) {
      if ('challengeId' in lab) indexById.set(lab.challengeId, index);
      index += 1;
    }
  }
  return indexById;
}

function labTrackId(challenge: ChallengePublic, shelfIndex: Map<string, number>): string {
  if (challenge.id.startsWith('api-')) {
    const fromShelf = shelfIndex.get(challenge.id);
    if (fromShelf) return `L${fromShelf}`;
  }
  const label = catalogIdLabel(challenge);
  return label === '—' ? '—' : `L${label}`;
}

/**
 * Ordered blogs + labs for a panel (same order as the track table).
 * Unfinalized packs still open their brief, matching the chapter shelf.
 * `openWhenLocked` is for signed-out visitors: the catalog marks every lab
 * locked during the pilot, and the shelf still lets them read it.
 */
export function buildPanelRoadmapNodes(
  panel: PlayPanel,
  readingTrack: ReadingTrack | null,
  byId: Map<string, ChallengePublic>,
  opts?: { openWhenLocked?: boolean },
): TrackRoadmapNode[] {
  const labPlayable = (challenge: ChallengePublic): boolean =>
    Boolean(opts?.openWhenLocked) || !challenge.locked;
  const nodes: TrackRoadmapNode[] = [];
  const shelfIndex = chapterShelfIndex(panel);

  if (readingTrack) {
    for (const item of readingTrack.listTrackItems()) {
      if (item.type === 'reading') {
        const reading = readingTrack.getReading(item.readingId);
        if (!reading) continue;
        if (reading.gatedByChallengeId && !byId.has(reading.gatedByChallengeId)) continue;
        nodes.push({
          kind: 'reading',
          key: item.id,
          trackId: reading.trackId,
          title: reading.title,
          href: readingTrack.readingPath(reading.slug),
        });
        continue;
      }
      const challenge = byId.get(item.challengeId);
      if (!challenge || isBoardChallenge(challenge)) continue;
      nodes.push({
        kind: 'lab',
        key: item.id,
        trackId: labTrackId(challenge, shelfIndex),
        title: displayChallengeTitle(challenge.id, challenge.title),
        challenge,
        playable: labPlayable(challenge),
        solved: Boolean(challenge.solved),
      });
    }
    return nodes;
  }

  for (const challengeId of panel.challengeIds) {
    const challenge = byId.get(challengeId);
    if (!challenge || isBoardChallenge(challenge)) continue;
    nodes.push({
      kind: 'lab',
      key: challenge.id,
      trackId: labTrackId(challenge, shelfIndex),
      title: displayChallengeTitle(challenge.id, challenge.title),
      challenge,
      playable: labPlayable(challenge),
      solved: Boolean(challenge.solved),
    });
  }

  return nodes;
}
