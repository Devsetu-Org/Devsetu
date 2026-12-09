/** One platform-wide lab chrome tour — shown on the first lab a browser opens. */

export const LAB_TOUR_DONE_KEY = 'devsetu.labTour.done.v1';

export type LabTourStepId =
  | 'brief'
  | 'guide'
  | 'submissions'
  | 'terminal'
  | 'editor'
  | 'investigation'
  | 'workspace'
  | 'timer'
  | 'reset'
  | 'submit';

export type LabTourStepDef = {
  id: LabTourStepId;
  title: string;
  body: string;
};

/** Ordered chrome stops. Missing targets are skipped at runtime. */
export const LAB_TOUR_STEPS: LabTourStepDef[] = [
  {
    id: 'brief',
    title: 'Description',
    body: 'Start here — the lab scenario and what you need to do.',
  },
  {
    id: 'guide',
    title: 'Guide',
    body: 'Some labs add a Guide tab with setup notes and hints. Open it when you need a nudge.',
  },
  {
    id: 'submissions',
    title: 'Submissions',
    body: 'Past attempts land here after you Submit — open a row to see the grader result.',
  },
  {
    id: 'terminal',
    title: 'Terminal',
    body: 'Switch here for your shell on the lab machine or cluster.',
  },
  {
    id: 'editor',
    title: 'Editor',
    body: 'Switch here to edit files or SQL when the lab asks for code on the box.',
  },
  {
    id: 'investigation',
    title: 'Investigation',
    body: 'Record what you found before Submit. Empty fields fail the grade.',
  },
  {
    id: 'workspace',
    title: 'Workspace',
    body: 'This panel is where you work — terminal, editor, or investigation fills this space.',
  },
  {
    id: 'timer',
    title: 'Timer',
    body: 'Timed labs show how long you have left. When it hits zero, the terminal closes.',
  },
  {
    id: 'reset',
    title: 'Reset',
    body: 'Start over on a fresh machine or clean namespace when you want a clean slate.',
  },
  {
    id: 'submit',
    title: 'Submit',
    body: 'When you think you are done, Submit grades the lab against the checks.',
  },
];

export function hasCompletedLabTour(): boolean {
  try {
    return window.localStorage.getItem(LAB_TOUR_DONE_KEY) === '1';
  } catch {
    return true;
  }
}

export function markLabTourCompleted(): void {
  try {
    window.localStorage.setItem(LAB_TOUR_DONE_KEY, '1');
  } catch {
    /* quota / private mode */
  }
}
