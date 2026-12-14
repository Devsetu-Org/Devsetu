/**
 * Code-lab Run/Submit for Software Engineer coding workspaces (HTTP & APIs, …).
 * Ephemeral runner on the Linux pool; Progress / Logs / Test cases in the UI.
 */

import axios from 'axios';
import { getAuthHeader } from './authApi';

export type CodeLabJobStatus =
  | 'queued'
  | 'starting'
  | 'running'
  | 'succeeded'
  | 'failed'
  | 'cancelled';

export type CodeLabGradeStatus = 'pending' | 'grading' | 'passed' | 'failed' | null;

export interface CodeLabJobRecord {
  id: string;
  status: CodeLabJobStatus;
  logs: string;
  exitCode: number | null;
  error: string | null;
  createdAt: number;
  finishedAt: number | null;
  mode?: 'run' | 'submit';
  gradeStatus?: CodeLabGradeStatus;
  challengeId?: string;
}

export interface CodeLabStarter {
  language: string;
  languages: string[];
  defaultLanguage: string;
  entryFile: string;
  files: Record<string, string>;
  /** Pack opted into on-demand ZubanLS for this language. */
  lspAvailable?: boolean;
  /** Paths the editor must keep planted (viewable, not editable). */
  readOnlyFiles?: string[];
}

const POLL_MS = 700;
const TERMINAL = new Set<CodeLabJobStatus>(['succeeded', 'failed', 'cancelled']);

function apiError(err: unknown, fallback: string): Error {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { error?: string } | undefined;
    if (data?.error) return new Error(data.error);
    if (err.message) return new Error(err.message);
  }
  if (err instanceof Error) return err;
  return new Error(fallback);
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = window.setTimeout(resolve, ms);
    const onAbort = (): void => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export async function fetchCodeLabStarter(
  challengeId: string,
  language?: string | null,
): Promise<CodeLabStarter> {
  try {
    const { data } = await axios.get('/api/session/code-lab/starter', {
      headers: getAuthHeader(),
      params: { challengeId, ...(language ? { language } : {}) },
    });
    return data as CodeLabStarter;
  } catch (err) {
    throw apiError(err, 'Could not load starter');
  }
}

export async function startCodeLabJob(body: {
  challengeId: string;
  mode: 'run' | 'submit';
  language?: string | null;
  files: Record<string, string>;
}): Promise<CodeLabJobRecord> {
  try {
    const { data } = await axios.post(
      '/api/session/code-lab/jobs',
      body,
      { headers: { ...getAuthHeader(), 'Content-Type': 'application/json' } },
    );
    return (data as { job: CodeLabJobRecord }).job;
  } catch (err) {
    throw apiError(err, 'Could not start job');
  }
}

export async function fetchCodeLabJob(jobId: string): Promise<CodeLabJobRecord> {
  try {
    const { data } = await axios.get(`/api/session/code-lab/jobs/${encodeURIComponent(jobId)}`, {
      headers: getAuthHeader(),
    });
    return (data as { job: CodeLabJobRecord }).job;
  } catch (err) {
    throw apiError(err, 'Could not load job');
  }
}

export async function cancelCodeLabJob(jobId: string): Promise<CodeLabJobRecord> {
  try {
    const { data } = await axios.delete(`/api/session/code-lab/jobs/${encodeURIComponent(jobId)}`, {
      headers: getAuthHeader(),
    });
    return (data as { job: CodeLabJobRecord }).job;
  } catch (err) {
    throw apiError(err, 'Could not cancel job');
  }
}

/** Poll until the job settles; streams status + full logs to callbacks. */
export async function runCodeLabJob(opts: {
  challengeId: string;
  mode: 'run' | 'submit';
  language?: string | null;
  files: Record<string, string>;
  signal?: AbortSignal;
  onJob: (job: CodeLabJobRecord) => void;
}): Promise<CodeLabJobRecord> {
  const started = await startCodeLabJob({
    challengeId: opts.challengeId,
    mode: opts.mode,
    language: opts.language,
    files: opts.files,
  });
  opts.onJob(started);
  let job = started;
  while (!TERMINAL.has(job.status)) {
    if (opts.signal?.aborted) {
      try {
        await cancelCodeLabJob(job.id);
      } catch {
        /* ignore */
      }
      throw new DOMException('Aborted', 'AbortError');
    }
    await sleep(POLL_MS, opts.signal);
    job = await fetchCodeLabJob(job.id);
    opts.onJob(job);
  }
  return job;
}
