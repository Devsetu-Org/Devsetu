/**
 * TravelBuddy is one project. From Build the Trips API on, later labs stay
 * locked on the home shelf until every earlier lab in this chain has an
 * accepted submit (click shows a popup). Unbuilt placeholders are left out
 * so they do not block the rest.
 *
 * Each lab ships a fixed starter (prior routes already written in setup).
 * We do not copy the learner's files from an earlier lab — that would re-pull
 * whatever they last edited there. Keep `carryInto` empty unless a future lab
 * explicitly needs live carry again.
 */

/**
 * When true, the in-lab editor right panel also gates until earlier labs have
 * an accepted submit. Keep false while testing a mid-chain lab by URL.
 */
export const CODE_LAB_ENFORCE_EARLIER_GATE = false;

/**
 * When true, the home shelf locks later labs until earlier ones in the chain
 * have an accepted submit (click shows a popup). Admins always bypass this.
 * Keep false while authoring / smoke-testing the shelf; flip true for learners.
 */
export const CODE_LAB_ENFORCE_SHELF_SEQUENCE = false;

export interface CodeLabCarryStep {
  challengeId: string;
  /** Short label for the gate / carry note. */
  label: string;
  /**
   * Files this lab may contribute. Copied only into labs listed in `carryInto`,
   * and only after an accepted submit.
   */
  ownedFiles: string[];
  /** Labs that receive `ownedFiles` from this step. Prefer [] — fixed starters. */
  carryInto: string[];
  /**
   * Substrings that mark the starter stub. A solved lab's saved file is
   * carried only when none of these remain.
   */
  stubMarkers: string[];
}

/** Oldest → newest. Shelf order, skipping packs that are not submittable yet. */
export const CODE_LAB_CARRY_CHAINS: CodeLabCarryStep[][] = [
  [
    {
      challengeId: 'api-f2-read-the-request',
      label: 'Build the Trips API',
      ownedFiles: [],
      carryInto: [],
      stubMarkers: [],
    },
    {
      challengeId: 'api-f3-check-ins-and-profile',
      label: 'Add Stops and Profile',
      ownedFiles: [],
      carryInto: [],
      stubMarkers: [],
    },
    {
      challengeId: 'api-02-page-the-stop-list',
      label: 'Page the Place Catalog',
      ownedFiles: [],
      carryInto: [],
      stubMarkers: [],
    },
    {
      challengeId: 'api-06-paging-fixtures-that-keep-changing',
      label: 'Keep Place Paging Stable When Places Change',
      ownedFiles: [],
      carryInto: [],
      stubMarkers: [],
    },
    {
      challengeId: 'api-07-the-four-counted-twice',
      label: 'Make Stop Writes Safe to Retry',
      ownedFiles: [],
      carryInto: [],
      stubMarkers: [],
    },
    {
      challengeId: 'api-05-too-many-stops',
      label: 'Slow Down the Hammering Client',
      ownedFiles: [],
      carryInto: [],
      stubMarkers: [],
    },
    {
      challengeId: 'api-08-two-organisers-one-fixture',
      label: 'Add ETags for Concurrent Edits',
      ownedFiles: [],
      carryInto: [],
      stubMarkers: [],
    },
    {
      challengeId: 'api-09-overs-is-not-a-number',
      label: 'Ship v2 Without Breaking Old Tabs',
      ownedFiles: [],
      carryInto: [],
      stubMarkers: [],
    },
    {
      challengeId: 'api-13-live-score-without-refresh',
      label: 'Update the Other Tab Without Refresh',
      ownedFiles: [],
      carryInto: [],
      stubMarkers: [],
    },
    {
      challengeId: 'api-14-fans-on-the-metro',
      label: 'Resume the Stream After a Drop',
      ownedFiles: [],
      carryInto: [],
      stubMarkers: [],
    },
    {
      challengeId: 'api-15-fantasyxi-api-review',
      label: 'Capstone: Pass the Friend App Checklist',
      ownedFiles: [],
      carryInto: [],
      stubMarkers: [],
    },
  ],
];

export function codeLabPersistId(challengeId: string, language: string): string {
  return `code-lab.${challengeId}.${language}`;
}

/**
 * Earlier steps before `challengeId` in its chain, or [] if not in a chain.
 * Used by the home shelf to lock later labs; always returns the chain order.
 */
export function earlierCodeLabSteps(challengeId: string): CodeLabCarryStep[] {
  for (const chain of CODE_LAB_CARRY_CHAINS) {
    const index = chain.findIndex((step) => step.challengeId === challengeId);
    if (index > 0) return chain.slice(0, index);
    if (index === 0) return [];
  }
  return [];
}

/** Earlier labs in this project that do not yet have an accepted submit. */
export function unfinishedCodeLabSteps(
  challengeId: string,
  solvedIds: ReadonlySet<string>,
): CodeLabCarryStep[] {
  return earlierCodeLabSteps(challengeId).filter((step) => !solvedIds.has(step.challengeId));
}
