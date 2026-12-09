/**
 * Progressive code-lab chains that share one app tree across labs.
 * Later labs ship prior work as a reference baseline; the workspace can
 * carry the learner's earlier files or soft-gate until they finish / opt in.
 */

export interface CodeLabCarryStep {
  challengeId: string;
  /** Short label for the gate / carry note. */
  label: string;
  /**
   * Files this lab owns for carry. Later labs' starters include the reference
   * versions; learner saves replace those once the step is finished.
   */
  ownedFiles: string[];
  /**
   * Substrings that mark the starter stub. A saved file is treated as done
   * once none of these remain (local progress without a server solve yet).
   */
  stubMarkers: string[];
}

/** Oldest → newest. Each entry lists what that lab contributes to later ones. */
export const CODE_LAB_CARRY_CHAINS: CodeLabCarryStep[][] = [
  [
    {
      challengeId: 'api-f2-read-the-request',
      label: 'Build the Trips API',
      ownedFiles: ['travelbuddy/trips.py'],
      stubMarkers: ['"not implemented"'],
    },
    {
      challengeId: 'api-f3-check-ins-and-profile',
      label: 'Add Stops and Profile',
      ownedFiles: ['travelbuddy/stops.py', 'travelbuddy/profile.py'],
      stubMarkers: ['"not implemented"'],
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
