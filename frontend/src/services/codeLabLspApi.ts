/**
 * ZubanLS for code-labs (Python). Starts with the workspace by default; toggle can stop it.
 * Pod start/stop/sync + WS URL helper.
 */

import axios from 'axios';
import { getAuthHeader, getToken } from './authApi';

export type CodeLabLspStatus =
  | 'starting'
  | 'ready'
  | 'stopping'
  | 'stopped'
  | 'error';

export interface CodeLabLspRecord {
  challengeId?: string;
  status: CodeLabLspStatus;
  error: string | null;
  createdAt?: number;
  lastActivityAt?: number;
  idleMs?: number;
  image?: string;
  server?: string;
  license?: string;
  notice?: string;
  enabledForChallenge?: boolean;
}

function apiError(err: unknown, fallback: string): Error {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { error?: string } | undefined;
    if (data?.error) return new Error(data.error);
    if (err.message) return new Error(err.message);
  }
  if (err instanceof Error) return err;
  return new Error(fallback);
}

export async function startCodeLabLsp(body: {
  challengeId: string;
  language: string;
  files: Record<string, string>;
}): Promise<CodeLabLspRecord> {
  try {
    const { data } = await axios.post(
      '/api/session/code-lab/lsp/start',
      body,
      { headers: { ...getAuthHeader(), 'Content-Type': 'application/json' } },
    );
    return (data as { lsp: CodeLabLspRecord }).lsp;
  } catch (err) {
    throw apiError(err, 'Could not start language intelligence');
  }
}

export async function syncCodeLabLsp(body: {
  challengeId: string;
  files: Record<string, string>;
}): Promise<CodeLabLspRecord> {
  try {
    const { data } = await axios.post(
      '/api/session/code-lab/lsp/sync',
      body,
      { headers: { ...getAuthHeader(), 'Content-Type': 'application/json' } },
    );
    return (data as { lsp: CodeLabLspRecord }).lsp;
  } catch (err) {
    throw apiError(err, 'Could not sync language intelligence');
  }
}

export async function stopCodeLabLsp(challengeId: string): Promise<CodeLabLspRecord> {
  try {
    const { data } = await axios.delete('/api/session/code-lab/lsp', {
      headers: getAuthHeader(),
      params: { challengeId },
    });
    return (data as { lsp: CodeLabLspRecord }).lsp;
  } catch (err) {
    throw apiError(err, 'Could not stop language intelligence');
  }
}

export async function fetchCodeLabLspStatus(challengeId: string): Promise<CodeLabLspRecord> {
  try {
    const { data } = await axios.get('/api/session/code-lab/lsp/status', {
      headers: getAuthHeader(),
      params: { challengeId },
    });
    return (data as { lsp: CodeLabLspRecord }).lsp;
  } catch (err) {
    throw apiError(err, 'Could not read language intelligence status');
  }
}

/** Browser WebSocket URL for the Zuban stdio bridge. */
export function codeLabLspWebSocketUrl(challengeId: string): string {
  const token = getToken() || '';
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = window.location.host;
  const q = new URLSearchParams({ token, challengeId });
  return `${proto}//${host}/ws/code-lab-lsp?${q.toString()}`;
}
