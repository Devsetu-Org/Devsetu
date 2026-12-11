/**
 * TravelBuddy is one project. From Build the Trips API on, each later lab's
 * editor stays closed until every earlier lab in this chain has an accepted
 * submit. Unbuilt placeholders are left out so they do not block the rest.
 *
 * File carry is separate from the lock. `carryInto` names the only lab that
 * receives that step's files. Every other lab keeps the tree it ships with.
 */

export interface CodeLabCarryStep {
  challengeId: string;
  /** Short label for the gate / carry note. */
  label: string;
  /**
   * Files this lab may contribute. Copied only into labs listed in `carryInto`,
   * and only after an accepted submit.
   */
  ownedFiles: string[];
  /** Labs that receive `ownedFiles` from this step. */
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
      ownedFiles: ['travelbuddy/trips.py'],
      carryInto: ['api-f3-check-ins-and-profile'],
      stubMarkers: ['"not implemented"'],
    },
    {
      challengeId: 'api-f3-check-ins-and-profile',
      label: 'Add Stops and Profile',
      ownedFiles: [],
      carryInto: [],
      stubMarkers: [],
    },
    {
      challengeId: 'api-01-saved-but-the-ball-is-gone',
      label: '"Saved" but the Task Is Gone',
      ownedFiles: [],
      carryInto: [],
      stubMarkers: [],
    },
    {
      challengeId: 'api-04-problem-details-everywhere',
      label: 'Give Every Error a Consistent Shape',
      ownedFiles: [],
      carryInto: [],
      stubMarkers: [],
    },
    {
      challengeId: 'api-06-paging-fixtures-that-keep-changing',
      label: 'Fix the Trip Timeline',
      ownedFiles: [],
      carryInto: [],
      stubMarkers: [],
    },
    {
      challengeId: 'api-07-the-four-counted-twice',
      label: 'Stop Flaky Retries From Doubling Stops',
      ownedFiles: [],
      carryInto: [],
      stubMarkers: [],
    },
    {
      challengeId: 'api-08-two-organisers-one-fixture',
      label: 'Two Tabs Editing One Trip',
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

/** Earlier steps before `challengeId` in its chain, or [] if not in a chain. */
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
