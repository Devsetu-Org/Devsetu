import {
  CODE_LAB_ENFORCE_EARLIER_GATE,
  earlierCodeLabSteps,
  codeLabPersistId,
  type CodeLabCarryStep,
} from '../constants/codeLabCarryChains';
import { readSavedFiles } from './workspaceFiles';

export interface CodeLabEarlierStep {
  challengeId: string;
  label: string;
  persistId: string;
  ownedFiles: string[];
  carryInto: string[];
  stubMarkers: string[];
}

export interface CodeLabCarryPlan {
  files: Record<string, string>;
  fromLearner: CodeLabEarlierStep[];
  unfinished: CodeLabEarlierStep[];
  /** Finished earlier steps that fell back to the planted reference. */
  fromReference: CodeLabEarlierStep[];
}

function looksLikeStub(source: string, stubMarkers: string[]): boolean {
  return stubMarkers.some((marker) => source.includes(marker));
}

export function resolveEarlierCodeLabSteps(
  challengeId: string,
  language: string,
): CodeLabEarlierStep[] {
  // In-lab editor gate (right panel). Shelf locking uses unfinishedCodeLabSteps
  // directly and does not depend on this flag.
  if (!CODE_LAB_ENFORCE_EARLIER_GATE) return [];
  return earlierCodeLabSteps(challengeId).map((step: CodeLabCarryStep) => ({
    challengeId: step.challengeId,
    label: step.label,
    persistId: codeLabPersistId(step.challengeId, language),
    ownedFiles: step.ownedFiles,
    carryInto: step.carryInto,
    stubMarkers: step.stubMarkers,
  }));
}

/**
 * A prior lab unlocks the next one only after an accepted submit.
 * Local edits stay on that lab until the grader records it solved.
 */
export function earlierStepFinished(
  step: CodeLabEarlierStep,
  solvedIds: ReadonlySet<string>,
): boolean {
  return solvedIds.has(step.challengeId);
}

/**
 * This lab's files, with carried paths taken from the plan. Steps that only
 * lock progress are not in the plan's carry lists, so their planted files stay.
 */
export function mergeCarriedFiles(
  base: Record<string, string>,
  plan: CodeLabCarryPlan,
): Record<string, string> {
  const next = { ...base };
  for (const step of [...plan.fromLearner, ...plan.fromReference]) {
    for (const path of step.ownedFiles) {
      if (path in plan.files) next[path] = plan.files[path];
    }
  }
  return next;
}

/**
 * Finished steps that name this lab in `carryInto` contribute their latest
 * non-stub owned files. Every earlier step that is not accepted leaves the
 * gate open, whether or not its files carry.
 */
export function planCodeLabCarry(
  starter: Record<string, string>,
  earlier: CodeLabEarlierStep[],
  solvedIds: ReadonlySet<string>,
  currentChallengeId: string,
  readSaved: (persistId: string) => Record<string, string> | null = readSavedFiles,
): CodeLabCarryPlan {
  const files = { ...starter };
  const fromLearner: CodeLabEarlierStep[] = [];
  const fromReference: CodeLabEarlierStep[] = [];
  const unfinished: CodeLabEarlierStep[] = [];

  for (const step of earlier) {
    if (!earlierStepFinished(step, solvedIds)) {
      unfinished.push(step);
      continue;
    }
    if (!step.carryInto.includes(currentChallengeId)) continue;
    const saved = readSaved(step.persistId);
    let carried = false;
    for (const path of step.ownedFiles) {
      if (!(path in starter)) continue;
      const source = saved?.[path];
      if (typeof source === 'string' && !looksLikeStub(source, step.stubMarkers)) {
        files[path] = source;
        carried = true;
      }
    }
    if (carried) fromLearner.push(step);
    else fromReference.push(step);
  }

  return { files, fromLearner, unfinished, fromReference };
}

export function codeLabCarryNote(plan: CodeLabCarryPlan): string | null {
  const parts: string[] = [];
  if (plan.fromLearner.length > 0) {
    const labels = plan.fromLearner.map((s) => s.label);
    const joined =
      labels.length <= 1
        ? labels.join('')
        : `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
    parts.push(`Your code from ${joined} is carried in.`);
  }
  if (plan.fromReference.length > 0) {
    const labels = plan.fromReference.map((s) => s.label);
    const joined =
      labels.length <= 1
        ? labels.join('')
        : `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
    const verb = plan.fromReference.length === 1 ? 'uses' : 'use';
    parts.push(`${joined} ${verb} the reference baseline.`);
  }
  return parts.length > 0 ? parts.join(' ') : null;
}
