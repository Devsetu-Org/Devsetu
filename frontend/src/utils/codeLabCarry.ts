import {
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

function ownedReady(
  saved: Record<string, string> | null,
  step: Pick<CodeLabEarlierStep, 'ownedFiles' | 'stubMarkers'>,
): boolean {
  if (!saved) return false;
  return step.ownedFiles.every((path) => {
    const source = saved[path];
    return typeof source === 'string' && !looksLikeStub(source, step.stubMarkers);
  });
}

export function resolveEarlierCodeLabSteps(
  challengeId: string,
  language: string,
): CodeLabEarlierStep[] {
  return earlierCodeLabSteps(challengeId).map((step: CodeLabCarryStep) => ({
    challengeId: step.challengeId,
    label: step.label,
    persistId: codeLabPersistId(step.challengeId, language),
    ownedFiles: step.ownedFiles,
    stubMarkers: step.stubMarkers,
  }));
}

/**
 * A prior lab is finished when the catalog marks it solved, or when every
 * owned file is saved locally without its stub markers.
 */
export function earlierStepFinished(
  step: CodeLabEarlierStep,
  solvedIds: ReadonlySet<string>,
  readSaved: (persistId: string) => Record<string, string> | null = readSavedFiles,
): boolean {
  if (solvedIds.has(step.challengeId)) return true;
  return ownedReady(readSaved(step.persistId), step);
}

/**
 * Builds this lab's starting files from earlier learner work. Finished steps
 * contribute their latest non-stub owned files when present; otherwise the
 * planted reference in `starter` stays. Unfinished steps leave the gate open.
 */
export function planCodeLabCarry(
  starter: Record<string, string>,
  earlier: CodeLabEarlierStep[],
  solvedIds: ReadonlySet<string>,
  readSaved: (persistId: string) => Record<string, string> | null = readSavedFiles,
): CodeLabCarryPlan {
  const files = { ...starter };
  const fromLearner: CodeLabEarlierStep[] = [];
  const fromReference: CodeLabEarlierStep[] = [];
  const unfinished: CodeLabEarlierStep[] = [];

  for (const step of earlier) {
    if (!earlierStepFinished(step, solvedIds, readSaved)) {
      unfinished.push(step);
      continue;
    }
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
