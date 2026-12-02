/**
 * Progress model for code-lab jobs: Waiting → Running → Passed/Failed.
 */

import {
  parseProjectRunProgress,
  type ProgressCase,
  type ProjectRunProgress,
} from './projectRunProgress';
import type { CodeLabJobRecord, CodeLabJobStatus } from '../services/codeLabApi';

export type CodeLabPhaseId = 'wait' | 'running' | 'done';

export interface CodeLabPhase {
  id: CodeLabPhaseId;
  label: string;
  state: 'pending' | 'active' | 'done' | 'failed';
  /** Wall time for this step (null = not reached yet). */
  durationMs: number | null;
}

const PHASE_RE = /^PHASE\s+(\w+)\s*$/i;

/** Runner PHASE ids that mean work has started (past resource wait). */
const RUNNING_PHASES = new Set(['preexec', 'exec', 'postexec', 'check']);

export function formatCodeLabStepDuration(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms) || ms < 0) return '';
  if (ms > 24 * 60 * 60 * 1000) return '';
  if (ms < 1000) return '<1s';
  const sec = Math.round(ms / 1000);
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s ? `${m}m ${s}s` : `${m}m`;
}

function seenPhases(logs: string): string[] {
  const seen: string[] = [];
  for (const line of logs.split('\n')) {
    const m = line.match(PHASE_RE);
    if (!m) continue;
    const id = m[1].toLowerCase();
    if (!seen.includes(id)) seen.push(id);
  }
  return seen;
}

export function codeLabActivePhaseId(
  job: CodeLabJobRecord | null,
  inFlight: boolean,
): CodeLabPhaseId {
  const logs = job?.logs || '';
  const seen = seenPhases(logs);
  const status: CodeLabJobStatus | undefined = job?.status;
  const failed = status === 'failed' || status === 'cancelled' || job?.gradeStatus === 'failed';
  const passed = status === 'succeeded' && job?.gradeStatus !== 'failed';
  const settled = failed || passed || status === 'succeeded' || status === 'failed' || status === 'cancelled';

  if (settled) return 'done';

  const hasRunningPhase = seen.some((id) => RUNNING_PHASES.has(id));
  if (hasRunningPhase || status === 'running') return 'running';

  return 'wait';
}

/**
 * Three UI steps with durations from client marks (flip times) + job clocks.
 * Pass `marks` from the workspace so live timers stay monotonic across polls.
 */
export function phasesFromJob(
  job: CodeLabJobRecord | null,
  inFlight: boolean,
  nowMs: number = Date.now(),
  marks?: { waitAt: number; runAt: number | null; doneAt: number | null },
): CodeLabPhase[] {
  const status: CodeLabJobStatus | undefined = job?.status;
  const failed = status === 'failed' || status === 'cancelled' || job?.gradeStatus === 'failed';
  const passed = status === 'succeeded' && job?.gradeStatus !== 'failed';
  const settled = failed || passed || status === 'succeeded' || status === 'failed' || status === 'cancelled';
  const activeId = codeLabActivePhaseId(job, inFlight);

  const t0 = marks?.waitAt ?? (Number(job?.createdAt) || nowMs);
  const tRun = marks?.runAt ?? null;
  const tDone = marks?.doneAt ?? (settled ? (Number(job?.finishedAt) || nowMs) : null);
  const endCap = tDone ?? nowMs;

  let waitMs: number | null = null;
  let runningMs: number | null = null;
  let doneMs: number | null = null;

  if (activeId === 'wait') {
    waitMs = Math.max(0, nowMs - t0);
  } else if (activeId === 'running') {
    const runStart = tRun ?? nowMs;
    waitMs = Math.max(0, runStart - t0);
    runningMs = Math.max(0, nowMs - runStart);
  } else {
    const runStart = tRun ?? t0;
    const doneAt = tDone ?? endCap;
    waitMs = Math.max(0, runStart - t0);
    runningMs = Math.max(0, doneAt - runStart);
    doneMs = Math.max(0, doneAt - t0);
  }

  const order: { id: CodeLabPhaseId; label: string }[] = [
    { id: 'wait', label: 'Waiting for resources' },
    { id: 'running', label: 'Running' },
    {
      id: 'done',
      label: failed ? 'Failed' : passed ? 'Passed' : 'Passed/Failed',
    },
  ];

  const activeIdx = order.findIndex((p) => p.id === activeId);

  return order.map((p, i) => {
    let state: CodeLabPhase['state'] = 'pending';
    if (i < activeIdx) state = 'done';
    else if (i === activeIdx) {
      if (p.id === 'done') state = failed ? 'failed' : passed ? 'done' : 'active';
      else state = 'active';
    }

    let durationMs: number | null = null;
    if (p.id === 'wait') durationMs = waitMs;
    else if (p.id === 'running') durationMs = i <= activeIdx ? runningMs : null;
    else if (p.id === 'done' && settled) durationMs = doneMs;

    return { ...p, state, durationMs };
  });
}

export function casesFromJob(job: CodeLabJobRecord | null): ProgressCase[] {
  if (!job?.logs) return [];
  const progress: ProjectRunProgress = parseProjectRunProgress(job.logs);
  return progress.cases;
}
