/**
 * Blog links shown at the end of a lab brief (Description tab).
 * Pilot set: 3 SWE + 2 DevOps openers.
 */

import { READING_TRACKS, type ReadingTrack } from './readingTracks';

export type LabBlogReference = {
  slug: string;
  title: string;
  href: string;
  trackLabel: string;
};

/** Closed-pilot polish set — 3 Software Engineer + 2 DevOps (+ Docker labs 00–04, 06–07). */
export const PILOT_LAB_IDS = [
  'git-01-first-commit-on-sprint-service',
  'api-00-say-it-in-http',
  'db-00-orient-in-the-booking-data',
  'db-01-your-first-select',
  'db-02-where-with-multiple-conditions',
  'db-03-join-orders-to-customers',
  'db-04-left-join-find-orphan-records',
  'db-05-count-bookings-per-show',
  'db-06-aggregations-daily-revenue',
  'db-07-group-by-and-having',
  'db-08-subquery-orders-above-average',
  'db-09-window-functions-running-total',
  'db-10-cte-readable-complex-query',
  'linux-00-first-shift-on-the-order-box',
  'docker-00-first-container-on-the-order-box',
  'docker-01-run-order-processor-in-a-container',
  'docker-02-inspect-and-manage-payment-handler',
  'docker-03-write-a-dockerfile-for-order-processor',
  'docker-04-fast-rebuilds-and-a-clean-image',
  'docker-06-run-order-processor-as-non-root',
  'docker-07-health-check-for-order-processor',
] as const;

/** Hard cap for the Description-tab References list. */
const MAX_LAB_BLOG_REFS = 2;

const PILOT_LAB_SET = new Set<string>(PILOT_LAB_IDS);

/**
 * Explicit brief prereqs when track interleave alone would miss earlier blogs
 * (e.g. Docker lab 01 needs B0 + B1; B0 only leads into lab 00).
 */
const LAB_BLOG_PREREQS: Record<string, string[]> = {
  'db-01-your-first-select': [
    'related-tables-and-joins',
    'sql-and-psql-basics',
  ],
  'db-02-where-with-multiple-conditions': [
    'related-tables-and-joins',
    'sql-and-psql-basics',
  ],
  'db-03-join-orders-to-customers': [
    'related-tables-and-joins',
    'sql-and-psql-basics',
  ],
  'db-04-left-join-find-orphan-records': [
    'related-tables-and-joins',
    'groups-aggregates-and-having',
  ],
  'db-05-count-bookings-per-show': [
    'groups-aggregates-and-having',
    'related-tables-and-joins',
  ],
  'db-06-aggregations-daily-revenue': [
    'groups-aggregates-and-having',
    'related-tables-and-joins',
  ],
  'db-07-group-by-and-having': [
    'groups-aggregates-and-having',
    'related-tables-and-joins',
  ],
  'db-08-subquery-orders-above-average': [
    'windows-and-readable-sql',
    'groups-aggregates-and-having',
  ],
  'db-09-window-functions-running-total': [
    'windows-and-readable-sql',
    'groups-aggregates-and-having',
  ],
  'db-10-cte-readable-complex-query': [
    'careful-writes-and-transactions',
    'windows-and-readable-sql',
  ],
  'docker-00-first-container-on-the-order-box': [
    'what-a-container-really-is',
    'run-inspect-and-manage-containers',
  ],
  'docker-01-run-order-processor-in-a-container': [
    'what-a-container-really-is',
    'run-inspect-and-manage-containers',
  ],
  'docker-02-inspect-and-manage-payment-handler': [
    'what-a-container-really-is',
    'run-inspect-and-manage-containers',
  ],
  'docker-03-write-a-dockerfile-for-order-processor': [
    'run-inspect-and-manage-containers',
    'dockerfiles-layers-and-cache',
  ],
  'docker-04-fast-rebuilds-and-a-clean-image': [
    'run-inspect-and-manage-containers',
    'dockerfiles-layers-and-cache',
  ],
  'docker-06-run-order-processor-as-non-root': [
    'dockerfiles-layers-and-cache',
    'images-that-behave-in-production',
  ],
  'docker-07-health-check-for-order-processor': [
    'dockerfiles-layers-and-cache',
    'images-that-behave-in-production',
  ],
};

function trackForChallenge(challengeId: string): ReadingTrack | null {
  if (challengeId.startsWith('git-')) return READING_TRACKS.git;
  if (challengeId.startsWith('api-')) return READING_TRACKS['http-apis'];
  if (challengeId.startsWith('db-') || challengeId.startsWith('data-')) {
    return READING_TRACKS.databases;
  }
  if (challengeId.startsWith('linux-')) return READING_TRACKS.linux;
  if (challengeId.startsWith('docker-')) return READING_TRACKS.docker;
  if (challengeId.startsWith('k8s-') && !challengeId.startsWith('k8s-platform-')) {
    return READING_TRACKS.kubernetes;
  }
  if (challengeId.startsWith('spark-') && !challengeId.includes('playground')) {
    // Platform Spark vs DE Spark — prefer DE when id is spark-de style; else platform.
    if (/^spark-(ch|de)/i.test(challengeId)) return READING_TRACKS['spark-de'];
    return READING_TRACKS.spark;
  }
  return null;
}

/** Readings that sit on the track after the previous lab and before this one. */
function readingsLeadingInto(track: ReadingTrack, challengeId: string): LabBlogReference[] {
  const out: LabBlogReference[] = [];
  const pending: string[] = [];
  for (const item of track.listTrackItems()) {
    if (item.type === 'reading') {
      pending.push(item.readingId);
      continue;
    }
    if (item.challengeId === challengeId) {
      for (const readingId of pending) {
        const reading = track.getReading(readingId);
        if (!reading) continue;
        out.push({
          slug: reading.slug,
          title: reading.title,
          href: track.readingPath(reading.slug),
          trackLabel: track.label,
        });
      }
      return out;
    }
    pending.length = 0;
  }
  return out;
}

/** Readings that list this lab under Related labs. */
function readingsThatCite(track: ReadingTrack, challengeId: string): LabBlogReference[] {
  const out: LabBlogReference[] = [];
  const seen = new Set<string>();
  for (const item of track.listTrackItems()) {
    if (item.type !== 'reading') continue;
    if (seen.has(item.readingId)) continue;
    seen.add(item.readingId);
    const reading = track.getReading(item.readingId);
    if (!reading) continue;
    if (!reading.relatedLabs.some((lab) => lab.challengeId === challengeId)) continue;
    out.push({
      slug: reading.slug,
      title: reading.title,
      href: track.readingPath(reading.slug),
      trackLabel: track.label,
    });
  }
  // Tracks that expose listReadings may include gated blogs not yet on the mixed list.
  if (track.listReadings) {
    for (const reading of track.listReadings()) {
      if (out.some((r) => r.slug === reading.slug)) continue;
      if (!reading.relatedLabs.some((lab) => lab.challengeId === challengeId)) continue;
      out.push({
        slug: reading.slug,
        title: reading.title,
        href: track.readingPath(reading.slug),
        trackLabel: track.label,
      });
    }
  }
  return out;
}

function refsForReadingIds(
  track: ReadingTrack,
  readingIds: string[],
): LabBlogReference[] {
  const out: LabBlogReference[] = [];
  for (const readingId of readingIds) {
    const reading = track.getReading(readingId);
    if (!reading) continue;
    out.push({
      slug: reading.slug,
      title: reading.title,
      href: track.readingPath(reading.slug),
      trackLabel: track.label,
    });
  }
  return out;
}

/**
 * Blog references for a lab brief. Empty outside the pilot set (for now).
 * At most {@link MAX_LAB_BLOG_REFS} links — explicit prereqs win, then track order.
 */
export function blogReferencesForLab(challengeId: string | null | undefined): LabBlogReference[] {
  if (!challengeId || !PILOT_LAB_SET.has(challengeId)) return [];
  const track = trackForChallenge(challengeId);
  if (!track) return [];

  const bySlug = new Map<string, LabBlogReference>();
  for (const ref of [
    ...refsForReadingIds(track, LAB_BLOG_PREREQS[challengeId] || []),
    ...readingsLeadingInto(track, challengeId),
    ...readingsThatCite(track, challengeId),
  ]) {
    if (!bySlug.has(ref.slug)) bySlug.set(ref.slug, ref);
    if (bySlug.size >= MAX_LAB_BLOG_REFS) break;
  }
  return [...bySlug.values()].slice(0, MAX_LAB_BLOG_REFS);
}
