'use strict';

import type { ExpressRequest, ExpressResponse, ExpressNextFunction } from './types/express';
import type { IncomingMessage } from 'http';
import type { Socket } from 'net';

require('dotenv').config({ override: true });

const http = require('http');
const express = require('express');
const { WebSocketServer } = require('ws');

const { runMigrations } = require('./db/migrate');
const sessionStore = require('./db/sessionStore');
const { loadChallengesFromDB, seedChallengesFromDisk } = require('./challenges/loader');
const { seedManualCatalog, startPackWatcher } = require('./challenges/seedManualCatalog');
const { VERIFIED_ROOT } = require('./sandbox/paths');

const contactRoutes = require('./routes/contact');
const authRoutes = require('./routes/auth');
const challengeRoutes = require('./routes/challenges');
const sessionRoutes = require('./routes/session');
const papersRoutes = require('./routes/papers');
const quizzesRoutes = require('./routes/quizzes');
const adminRoutes = require('./routes/admin');
const devDbRoutes = require('./routes/devDb');
const leaderboardRoutes = require('./routes/leaderboard');
const billingRoutes = require('./routes/billing');
const notifyRoutes = require('./routes/notify');
const monthlyPaperRoutes = require('./routes/monthlyPaper');
const profileRoutes = require('./routes/profile');
const waitlistRoutes = require('./routes/waitlist');
const projectsRoutes = require('./routes/projects');
const pilotAccessRoutes = require('./routes/pilotAccess');
const { requireAdminWhenAccessLocked } = require('./auth/middleware');

const terminalService = require('./observability/terminalService');
const k8sTerminalService = require('./observability/k8sTerminalService');
const metricsService = require('./observability/metricsService');
const codeLabLspService = require('./observability/codeLabLspService');

const PORT = parseInt(process.env.PORT || '4000', 10);

const app = express();
app.post(
  '/api/billing/webhook',
  express.raw({ type: 'application/json', limit: '1mb' }),
  billingRoutes.webhookHandler,
);
app.use(express.json({ limit: '2mb' }));

app.use((req: ExpressRequest, _res: ExpressResponse, next: ExpressNextFunction) => {
  console.log(`[http] ${req.method} ${req.url}`);
  next();
});

app.get('/health', (_req: ExpressRequest, res: ExpressResponse) => res.json({ ok: true, ts: Date.now() }));

// Public while access is locked: contact, auth (so admins can sign in), waitlist join.
app.use('/api/contact', contactRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/waitlist', waitlistRoutes);

// Browse catalog while locked; opening labs is refused in labAccess / session.
app.use('/api/challenges', challengeRoutes);
app.use('/api/leaderboard', leaderboardRoutes);
app.use('/api/monthly-paper', monthlyPaperRoutes);
app.use('/api/papers', papersRoutes);

// Sessions: assertLabUnlocked allows the public Git pilot while ACCESS_LOCKED
// still blocks other tracks. Billing / admin / projects stay admin-only.
app.use('/api/session', sessionRoutes);
// Live spend / admin — admin-only while ACCESS_LOCKED (set ACCESS_LOCKED=0 to reopen).
// Profile (picture, activity, badges) stays open to any signed-in account. The
// routes themselves require a JWT. Pilots were getting 403 here, which the
// picture picker reports as "Could not save your picture."
app.use('/api/quizzes', requireAdminWhenAccessLocked, quizzesRoutes);
app.use('/api/admin', requireAdminWhenAccessLocked, adminRoutes);
app.use('/api/billing', requireAdminWhenAccessLocked, billingRoutes);
app.use('/api/notify', requireAdminWhenAccessLocked, notifyRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/projects', requireAdminWhenAccessLocked, projectsRoutes);
app.use('/api/pilot-access', pilotAccessRoutes);
app.use('/api/dev/db', requireAdminWhenAccessLocked, devDbRoutes);

app.use((err: Error & { status?: number }, _req: ExpressRequest, res: ExpressResponse, _next: ExpressNextFunction) => {
  console.error('[http] unhandled error', err);
  res.status(err.status || 500).json({ error: err.message || 'internal error' });
});

const server = http.createServer(app);

const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (req: IncomingMessage, socket: Socket, head: Buffer) => {
  let pathname: string;
  try {
    pathname = new URL(req.url || '', `http://${req.headers.host}`).pathname;
  } catch (_e) {
    socket.destroy();
    return;
  }

  // Product APIs are admin-only while ACCESS_LOCKED; non-admins cannot start sessions,
  // so terminal upgrades stay gated by session existence.
  const handlers: Record<string, (ws: unknown, req: IncomingMessage) => void> = {
    '/ws/terminal': terminalService.handleConnection,
    '/ws/k8s-terminal': k8sTerminalService.handleConnection,
    '/ws/metrics': metricsService.handleConnection,
    '/ws/code-lab-lsp': codeLabLspService.handleConnection,
  };

  const handler = handlers[pathname];
  if (!handler) {
    socket.destroy();
    return;
  }

  wss.handleUpgrade(req, socket, head, (ws: unknown) => {
    handler(ws, req);
  });
});

async function start(): Promise<void> {
  console.log('[boot] running migrations...');
  await runMigrations();
  try {
    const { loadPilotAccess } = require('./billing/pilotAccess');
    await loadPilotAccess(true);
  } catch (e: unknown) {
    console.warn('[boot] pilot access load skipped:', (e as Error).message);
  }

  try {
    const { cleanupSparkWorkspaces } = require('./workspace/cleanupSparkWorkspaces');
    console.log('[boot] consolidating spark workspaces (1 per user+challenge)...');
    await cleanupSparkWorkspaces();
  } catch (e: unknown) {
    console.warn('[boot] spark workspace cleanup skipped:', (e as Error).message);
  }

  console.log('[boot] restoring active sessions from db...');
  await sessionStore.restoreFromDB();

  try {
    const sessionIdle = require('./workspace/sessionIdle');
    sessionIdle.startIdleWatcher();
  } catch (e: unknown) {
    console.warn('[boot] session idle watcher skipped:', (e as Error).message);
  }

  try {
    require('./workspace/codeLabLsp').startIdleReaper();
  } catch (e: unknown) {
    console.warn('[boot] code-lab LSP idle reaper skipped:', (e as Error).message);
  }

  if (process.env.K8S_LAB_KUBECONFIG || process.env.KUBECONFIG) {
    require('./workspace/k8sCapacity').start();
    try {
      require('./workspace/poolAutoscale').startPoolAutoscale();
    } catch (e: unknown) {
      console.warn('[boot] pool autoscale skipped:', (e as Error).message);
    }
    try {
      require('./workspace/sparkPlatformK8s').startClusterCleanupWatcher();
    } catch (e: unknown) {
      console.warn('[boot] spark cluster cleanup watcher skipped:', (e as Error).message);
    }
  }

  try {
    const labShell = require('./workspace/labShell');
    if (labShell.enabled()) {
      const sessionStore = require('./db/sessionStore');
      await labShell.sweepShellContainers();
      await labShell.ensureInfra();
      setInterval(() => {
        void labShell.sweepShellContainers((sid: string) => {
          const s = sessionStore.get(sid);
          return Boolean(s && s.status === 'active');
        });
      }, 5 * 60 * 1000).unref();
      console.log('[boot] k8s lab shell isolation ready');
    }
  } catch (e: unknown) {
    console.error('[boot] k8s lab shell isolation setup failed:', (e as Error).message);
  }

  console.log('[boot] disk challenge seed (no-op under catalog v2)...');
  await seedChallengesFromDisk(VERIFIED_ROOT);

  console.log('[boot] seeding manual challenge catalog...');
  await seedManualCatalog();

  console.log('[boot] loading challenges from db...');
  await loadChallengesFromDB();
  startPackWatcher();

  try {
    const { syncSparkJobWatcherToPlatform } = require('./admin/settings');
    await syncSparkJobWatcherToPlatform();
  } catch (e: unknown) {
    console.warn('[boot] spark watcher sync skipped:', (e as Error).message);
  }

  server.listen(PORT, () => {
    console.log(`[boot] backend listening on http://localhost:${PORT}`);
  });
}

start().catch((err: Error) => {
  console.error('[boot] fatal error during startup', err);
  process.exit(1);
});

process.on('SIGTERM', () => {
  console.log('[boot] received SIGTERM, shutting down');
  server.close(() => process.exit(0));
});
