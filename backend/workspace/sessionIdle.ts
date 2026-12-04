'use strict';

/**
 * Close a lab after a fixed time from when the shell is ready (45 minutes by default).
 * Boot, image pull, and setup do not count. Typing does not add time.
 *
 * Closing the browser tab only drops the tab lease — it used to leave the lab
 * (and its Karpenter node) running until the 45m clock. After the last heartbeat
 * goes quiet for SESSION_ABANDON_MS (default 2m), **node-backed** labs are ended
 * so Karpenter nodes can sleep.
 *
 * spark-platform (Data Engineer Spark) is MinIO workspace only — no dedicated node.
 * Do not abandon it on quiet heartbeats, and do not end it on the 45m lab clock:
 * browsers throttle background timers, and DE learners often sit in Spec/editor for
 * a long time before the first Run/Submit. Those sessions end on explicit Leave /
 * force-start of another lab only.
 *
 * Kubernetes namespace labs park via endK8sSession. Linux and Docker sandboxes are
 * ephemeral: the pod is deleted and nothing is saved.
 */

import type { GameSession } from '../types/domain';

const sessionStore = require('../db/sessionStore');
const sessionExclusivity = require('./sessionExclusivity');
const sparkLifecycle = require('./sparkLifecycle');
const boardLifecycle = require('./boardLifecycle');
const k8sLifecycle = require('./k8sLifecycle');
const lifecycle = require('../sandbox/sessionLifecycle');
const terminalEventBus = require('../observability/terminalEventBus');

const IDLE_MS = Math.max(
  60_000,
  Number(process.env.SESSION_IDLE_TIMEOUT_MS || 45 * 60 * 1000),
);
/** No tab heartbeat for this long → end the lab (covers close-tab without Leave). */
const ABANDON_MS = Math.max(
  60_000,
  Number(process.env.SESSION_ABANDON_MS || 2 * 60 * 1000),
);
const SWEEP_MS = Math.max(
  15_000,
  Number(process.env.SESSION_IDLE_SWEEP_MS || 60_000),
);

/** Runtimes that hold a billed/dedicated machine — quiet tabs should free them. */
const ABANDON_RUNTIMES = new Set(['kubernetes']);

let sweepTimer: ReturnType<typeof setInterval> | null = null;
let ending = new Set<string>();

/** When the lab clock started. 0 until the shell (or a non-shell lab) is ready. */
function openedAt(session: GameSession & { lastActivityAt?: number | null }): number {
  const started = Number(session.lastActivityAt);
  return Number.isFinite(started) && started > 0 ? started : 0;
}

/**
 * Start the lab clock once. Later attaches and activity leave it alone.
 * Call this when the shell is up, or when a board/Spark lab is handed to the browser.
 */
function markLabClockStarted(sessionId: string | null | undefined): void {
  if (!sessionId) return;
  const session = sessionStore.get(sessionId) as (GameSession & { lastActivityAt?: number | null }) | null;
  if (!session || session.status !== 'active') return;
  if (openedAt(session)) return;
  session.lastActivityAt = Date.now();
}

async function endSessionById(sessionId: string, reason: string): Promise<void> {
  if (ending.has(sessionId)) return;
  const before = sessionStore.get(sessionId) as GameSession | null;
  if (!before || before.status !== 'active') return;

  ending.add(sessionId);
  try {
    // Remember why before teardown. The heartbeat uses this to close the terminal
    // instead of dumping the shell's disconnect logs.
    before.endReason = reason;
    let session: GameSession;
    if (before.runtime === 'spark-platform') {
      session = await sparkLifecycle.endSparkSession(sessionId);
    } else if (before.runtime === 'board') {
      session = await boardLifecycle.endBoardSession(sessionId);
    } else if (before.runtime === 'kubernetes') {
      session = await k8sLifecycle.endK8sSession(sessionId);
    } else {
      session = await lifecycle.end(sessionId);
      await sessionStore.persistRow(session);
    }
    console.log(
      `[session-idle] ended ${sessionId} runtime=${before.runtime || 'compose'} reason=${reason}`,
    );
    terminalEventBus.emit('session_end', { sessionId, reason, session });
    sessionExclusivity.clearTracking(sessionId);
  } catch (err: unknown) {
    console.warn(
      `[session-idle] failed to end ${sessionId}: ${(err as Error).message || err}`,
    );
  } finally {
    ending.delete(sessionId);
  }
}

async function sweepOnce(): Promise<void> {
  const now = Date.now();
  const idle: string[] = [];
  const abandoned: string[] = [];
  for (const session of sessionStore.all() as Array<GameSession & { lastActivityAt?: number | null }>) {
    if (session.status !== 'active') continue;
    if (session.runtime === 'kubernetes' && k8sLifecycle.isStartInFlight(session.id)) continue;

    // DE Spark workspaces are not node-backed — never auto-end them here.
    if (session.runtime === 'spark-platform') continue;

    if (ABANDON_RUNTIMES.has(String(session.runtime || ''))) {
      const seen = sessionExclusivity.lastSeenAt(session.id);
      if (seen != null && now - seen >= ABANDON_MS) {
        abandoned.push(session.id);
        continue;
      }
    }

    const opened = openedAt(session);
    if (opened > 0) {
      if (now - opened >= IDLE_MS) idle.push(session.id);
      continue;
    }
    // Shell never connected: still tear down after one lab window from session create.
    const created = Number(session.startTime) || 0;
    if (created > 0 && now - created >= IDLE_MS) idle.push(session.id);
  }
  for (const id of abandoned) {
    await endSessionById(id, 'tab_closed');
  }
  for (const id of idle) {
    await endSessionById(id, 'idle_timeout');
  }
}

function startIdleWatcher(): void {
  if (sweepTimer) return;
  console.log(
    `[session-idle] watcher on (timeout=${Math.round(IDLE_MS / 1000)}s abandon=${Math.round(ABANDON_MS / 1000)}s sweep=${Math.round(SWEEP_MS / 1000)}s)`,
  );
  sweepTimer = setInterval(() => {
    void sweepOnce();
  }, SWEEP_MS);
  if (typeof sweepTimer.unref === 'function') sweepTimer.unref();
}

function stopIdleWatcher(): void {
  if (!sweepTimer) return;
  clearInterval(sweepTimer);
  sweepTimer = null;
}

module.exports = {
  IDLE_MS,
  ABANDON_MS,
  markLabClockStarted,
  openedAt,
  startIdleWatcher,
  stopIdleWatcher,
  sweepOnce,
  endSessionById,
};
