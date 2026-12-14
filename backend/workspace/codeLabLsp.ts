'use strict';

/**
 * On-demand ZubanLS pods for Software Engineer code-labs.
 *
 * Opt-in only (learner toggle). Spins a lean pod on labs-linux-elastic, syncs
 * the browser workspace, and exposes `zuban server` over kubectl exec for the
 * WebSocket bridge (observability/codeLabLspService.ts).
 *
 * Env:
 *   CODE_LAB_LSP_IMAGE — default ECR zuban-lsp:v0.2
 *   CODE_LAB_LSP_IDLE_MS — idle teardown (default 12 min)
 *   CODE_LAB_LSP_READY_TIMEOUT_S — pod Ready wait (default 300)
 */

const { spawn, spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const k8s = require('./k8sCluster');
const { sanitizeOwner } = require('./workspaceStore');

const IMAGE = process.env.CODE_LAB_LSP_IMAGE
  || '204098850303.dkr.ecr.ap-south-2.amazonaws.com/devlabs/zuban-lsp:v0.2';
const IDLE_MS = Math.max(60_000, Number(process.env.CODE_LAB_LSP_IDLE_MS || 12 * 60 * 1000));
const READY_TIMEOUT_S = Math.max(60, Number(process.env.CODE_LAB_LSP_READY_TIMEOUT_S || 300));
const MAX_FILES = 200;
const MAX_BYTES = 2 * 1024 * 1024;
const POD = 'lsp';
const CONTAINER = 'zuban';
const WORK = '/workspace';

type LspStatus = 'starting' | 'ready' | 'stopping' | 'stopped' | 'error';

type LspSession = {
  key: string;
  userId: string;
  challengeId: string;
  ns: string;
  status: LspStatus;
  error: string | null;
  createdAt: number;
  lastActivityAt: number;
  abort: AbortController;
  /** Colon-separated import roots for sibling modules (`import db` in travelbuddy/). */
  pythonPath: string;
};

const sessions = new Map<string, LspSession>();

function runError(status: number, code: string, message: string): Error {
  return Object.assign(new Error(message), { status, code });
}

function sessionKey(userId: string, challengeId: string): string {
  return `${sanitizeOwner(userId)}::${challengeId}`;
}

function namespaceFor(userId: string): string {
  const owner = sanitizeOwner(userId || 'anonymous').toLowerCase();
  const base = `lsp-${owner}`.replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-');
  return base.slice(0, 63).replace(/-$/, '') || 'lsp-anonymous';
}

function labelValue(raw: string): string {
  return raw.replace(/[^A-Za-z0-9._-]/g, '-').slice(0, 63).replace(/[^A-Za-z0-9]+$/, '') || 'lsp';
}

function touch(session: LspSession): void {
  session.lastActivityAt = Date.now();
}

function publicSession(session: LspSession): Record<string, unknown> {
  return {
    challengeId: session.challengeId,
    status: session.status,
    error: session.error,
    createdAt: session.createdAt,
    lastActivityAt: session.lastActivityAt,
    idleMs: IDLE_MS,
    image: IMAGE,
    server: 'zuban',
    license: 'AGPL-3.0',
    notice: 'Language intelligence uses Zuban (AGPL-3.0). Source: https://github.com/zubanls/zuban',
  };
}

/** LSM chapters start Zuban with the workspace. Ids are `minor.lsm-tree.<chapter>.python`. */
function projectPythonLspId(challengeId: string): boolean {
  return /^minor\.lsm-tree\.[a-z0-9-]+\.python$/.test(challengeId);
}

function readPack(challengeId: string): Record<string, unknown> | null {
  try {
    const packFile = path.join(__dirname, '../challenges/packs', `${challengeId}.json`);
    return JSON.parse(fs.readFileSync(packFile, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * HTTP & APIs + Databases code-labs always require Zuban — never optional.
 * Other tracks still opt in via platformSpec.codeLab.lsp.python.
 */
function challengeRequiresPythonLsp(challengeId: string): boolean {
  if (projectPythonLspId(challengeId)) return true;
  const raw = readPack(challengeId);
  const panel = String((raw as { play?: { panelId?: string } } | null)?.play?.panelId || '');
  return panel === 'http-apis' || panel === 'databases';
}

/** Pack gate: required panels, explicit lsp.python, or an LSM Python chapter. */
function challengeAllowsPythonLsp(challengeId: string): boolean {
  if (challengeRequiresPythonLsp(challengeId)) return true;
  const raw = readPack(challengeId);
  return Boolean(
    (raw as { platformSpec?: { codeLab?: { lsp?: { python?: boolean } } } } | null)
      ?.platformSpec?.codeLab?.lsp?.python,
  );
}

function validateFiles(files: Record<string, string>): void {
  const paths = Object.keys(files || {});
  if (paths.length > MAX_FILES) {
    throw runError(413, 'TOO_MANY_FILES', `At most ${MAX_FILES} files for LSP sync.`);
  }
  let bytes = 0;
  for (const [rel, content] of Object.entries(files || {})) {
    const p = String(rel || '').replace(/\\/g, '/').replace(/^\/+/, '');
    if (!p || p.includes('..') || p.startsWith('/') || p.includes('\0')) {
      throw runError(400, 'BAD_PATH', `Invalid path: ${rel}`);
    }
    bytes += Buffer.byteLength(String(content ?? ''), 'utf8');
    if (bytes > MAX_BYTES) {
      throw runError(413, 'WORKSPACE_TOO_LARGE', `Workspace exceeds ${MAX_BYTES} bytes.`);
    }
  }
}

/**
 * Import roots so `import db` resolves when the file lives in travelbuddy/db.py
 * (Submit runs with cwd=travelbuddy; the LSP workspace root is /workspace).
 *
 * Project chapters are one package under that root (`lsmkv/...`). Putting
 * `lsmkv/` and `lsmkv/memtable/` on the path makes Zuban treat each file as a
 * loose script, so `from .skiplist` does not resolve. Those labs keep `/workspace` only.
 */
function pythonImportPath(files: Record<string, string>, challengeId = ''): string {
  if (projectPythonLspId(challengeId)) return WORK;
  const roots = new Set<string>([WORK]);
  for (const relRaw of Object.keys(files || {})) {
    const rel = String(relRaw || '').replace(/\\/g, '/').replace(/^\/+/, '');
    if (!rel.endsWith('.py')) continue;
    const dir = path.posix.dirname(rel);
    if (!dir || dir === '.') continue;
    const parts = dir.split('/').filter(Boolean);
    for (let i = 1; i <= parts.length; i += 1) {
      roots.add(`${WORK}/${parts.slice(0, i).join('/')}`);
    }
  }
  return [...roots].sort().join(':');
}

function shellSingleQuote(value: string): string {
  return `'${String(value).replace(/'/g, `'\\''`)}'`;
}

function namespaceYaml(ns: string): string {
  return `
apiVersion: v1
kind: Namespace
metadata:
  name: ${ns}
  labels:
    app.kubernetes.io/managed-by: devlabs
    app.kubernetes.io/component: code-lab-lsp
    pod-security.kubernetes.io/enforce: baseline
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: dl-lsp-isolation
  namespace: ${ns}
  labels:
    app.kubernetes.io/managed-by: devlabs
spec:
  podSelector: {}
  policyTypes: [Ingress, Egress]
  ingress:
    - from:
        - podSelector: {}
  egress:
    - to:
        - podSelector: {}
    - to:
        - namespaceSelector:
            matchLabels:
              kubernetes.io/metadata.name: kube-system
          podSelector:
            matchLabels:
              k8s-app: kube-dns
      ports:
        - {protocol: UDP, port: 53}
        - {protocol: TCP, port: 53}
`;
}

function podYaml(ns: string, challengeId: string, userId: string): string {
  return `
apiVersion: v1
kind: Pod
metadata:
  name: ${POD}
  namespace: ${ns}
  labels:
    app: code-lab-lsp
    app.kubernetes.io/managed-by: devlabs
    app.kubernetes.io/component: code-lab-lsp
    devlabs.io/challenge: ${labelValue(challengeId)}
    devlabs.io/user: ${labelValue(userId)}
  annotations:
    karpenter.sh/do-not-disrupt: "true"
spec:
  hostname: code-lab-lsp
  automountServiceAccountToken: false
  enableServiceLinks: false
  restartPolicy: Never
  terminationGracePeriodSeconds: 5
  nodeSelector:
    devlabs.io/pool: linux
  tolerations:
    - key: devlabs.io/pool
      value: linux
      effect: NoSchedule
  containers:
    - name: ${CONTAINER}
      image: ${IMAGE}
      imagePullPolicy: Always
      command: ["sleep", "infinity"]
      workingDir: ${WORK}
      env:
        - { name: HOME, value: "/home/learner" }
        - { name: PYTHONPATH, value: "/workspace" }
      securityContext:
        allowPrivilegeEscalation: false
        runAsNonRoot: true
        runAsUser: 1000
        runAsGroup: 1000
        capabilities:
          drop: ["ALL"]
        seccompProfile:
          type: RuntimeDefault
      resources:
        requests:
          cpu: 100m
          memory: 128Mi
          ephemeral-storage: 256Mi
        limits:
          cpu: 200m
          memory: 150Mi
          ephemeral-storage: 1Gi
`;
}

async function ensureNamespace(ns: string): Promise<void> {
  await k8s.kubectlOk(['apply', '-f', '-'], { input: namespaceYaml(ns), timeoutMs: 30_000 });
}

async function deleteLspPod(ns: string): Promise<void> {
  await k8s.kubectlOk(
    ['delete', 'pod', POD, '-n', ns, '--ignore-not-found', '--grace-period=1', '--wait=false'],
    { timeoutMs: 30_000 },
  ).catch(() => undefined);
}

async function createPod(ns: string, challengeId: string, userId: string): Promise<void> {
  await deleteLspPod(ns);
  await k8s.kubectlOk(['apply', '-f', '-'], {
    input: podYaml(ns, challengeId, userId),
    timeoutMs: 30_000,
  });
  const ready = await k8s.runKubectl(
    ['wait', '--for=condition=Ready', `pod/${POD}`, '-n', ns, `--timeout=${READY_TIMEOUT_S}s`],
    { timeoutMs: (READY_TIMEOUT_S + 15) * 1000 },
  );
  if (ready.code !== 0) {
    const describe = await k8s.runKubectl(
      ['describe', 'pod', POD, '-n', ns],
      { timeoutMs: 20_000 },
    ).catch(() => ({ stdout: '', stderr: '' }));
    throw runError(
      503,
      'POD_NOT_READY',
      `Language server pod did not become Ready.\n${(describe.stdout || describe.stderr || ready.stderr || '').slice(0, 1500)}`,
    );
  }
}

function writeWorkspaceTree(files: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dl-code-lab-lsp-'));
  for (const [relRaw, content] of Object.entries(files)) {
    const rel = String(relRaw).replace(/\\/g, '/').replace(/^\/+/, '');
    const full = path.join(root, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, String(content ?? ''), 'utf8');
  }
  return root;
}

function makeTar(workDir: string): string {
  const tarPath = path.join(os.tmpdir(), `dl-code-lab-lsp-${crypto.randomBytes(6).toString('hex')}.tar`);
  const packed = spawnSync('tar', ['cf', tarPath, '-C', workDir, '.'], { encoding: 'utf8' });
  if (packed.status !== 0) {
    fs.rmSync(tarPath, { force: true });
    throw runError(500, 'TAR_FAILED', packed.stderr || 'Could not pack workspace.');
  }
  return tarPath;
}

function streamTarToPod(ns: string, tarPath: string, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const fail = (err: Error): void => {
      if (settled) return;
      settled = true;
      reject(err);
    };
    void k8s.controllerKubectlCommand([
      'exec', '-i', '-n', ns, POD, '-c', CONTAINER, '--',
      'tar', 'xf', '-', '-C', WORK,
    ]).then(
      (cmd: { args: string[]; env: NodeJS.ProcessEnv }) => {
        if (signal.aborted) {
          fail(runError(499, 'CANCELLED', 'LSP start cancelled.'));
          return;
        }
        const child = spawn('kubectl', cmd.args, { env: cmd.env, stdio: ['pipe', 'pipe', 'pipe'] });
        let stderr = '';
        const onAbort = (): void => {
          child.kill('SIGKILL');
          fail(runError(499, 'CANCELLED', 'LSP start cancelled.'));
        };
        signal.addEventListener('abort', onAbort, { once: true });
        child.stderr?.on('data', (chunk: Buffer) => {
          if (stderr.length < 4000) stderr += chunk.toString('utf8');
        });
        child.on('error', (err: Error) => {
          signal.removeEventListener('abort', onAbort);
          fail(err);
        });
        child.on('close', (code: number | null) => {
          signal.removeEventListener('abort', onAbort);
          if (settled) return;
          settled = true;
          if (signal.aborted) {
            reject(runError(499, 'CANCELLED', 'LSP start cancelled.'));
            return;
          }
          if (code !== 0) {
            reject(runError(502, 'SYNC_FAILED', stderr.trim() || `tar extract exited ${code}`));
            return;
          }
          resolve();
        });
        fs.createReadStream(tarPath)
          .on('error', (err: Error) => fail(err))
          .pipe(child.stdin!);
      },
      (err: Error) => fail(err),
    );
  });
}

async function syncFiles(
  ns: string,
  files: Record<string, string>,
  signal: AbortSignal,
  challengeId: string,
): Promise<string> {
  validateFiles(files);
  const pythonPath = pythonImportPath(files, challengeId);
  const workDir = writeWorkspaceTree(files);
  let tarPath = '';
  try {
    await k8s.kubectlOk(
      ['exec', '-n', ns, POD, '-c', CONTAINER, '--', 'bash', '-lc', `mkdir -p ${WORK} && find ${WORK} -mindepth 1 -delete`],
      { timeoutMs: 30_000 },
    );
    tarPath = makeTar(workDir);
    await streamTarToPod(ns, tarPath, signal);
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
    if (tarPath) fs.rmSync(tarPath, { force: true });
  }
  return pythonPath;
}

function getSession(userId: string, challengeId: string): LspSession | null {
  return sessions.get(sessionKey(userId, challengeId)) || null;
}

/** Wait for an in-flight start instead of returning status "starting" to callers. */
async function waitWhileStarting(session: LspSession): Promise<void> {
  const deadline = Date.now() + READY_TIMEOUT_S * 1000;
  while (session.status === 'starting') {
    if (Date.now() > deadline) {
      throw runError(504, 'LSP_START_TIMEOUT', 'Language server start timed out.');
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

async function startSession(opts: {
  userId: string;
  challengeId: string;
  language: string;
  files: Record<string, string>;
}): Promise<Record<string, unknown>> {
  const userId = sanitizeOwner(opts.userId || '');
  const challengeId = String(opts.challengeId || '');
  if (!userId) throw runError(401, 'NO_USER', 'Authentication required.');
  if (!challengeId) throw runError(400, 'NO_CHALLENGE', 'challengeId is required.');
  if (String(opts.language || '') !== 'python') {
    throw runError(400, 'LSP_LANG', 'Language intelligence is Python-only for now.');
  }
  if (!challengeAllowsPythonLsp(challengeId)) {
    throw runError(403, 'LSP_DISABLED', 'Language intelligence is not enabled for this lab.');
  }
  validateFiles(opts.files || {});

  const key = sessionKey(userId, challengeId);
  const existing = sessions.get(key);
  if (existing) {
    touch(existing);
    // A second Start (boot effect re-run, double click) must wait — returning
    // status "starting" makes the client treat the pod as failed.
    if (existing.status === 'starting') {
      await waitWhileStarting(existing);
    }
    const current = sessions.get(key);
    if (current?.status === 'ready') {
      try {
        current.pythonPath = await syncFiles(current.ns, opts.files || {}, current.abort.signal, challengeId);
      } catch {
        /* keep prior tree */
      }
      touch(current);
      return publicSession(current);
    }
    // Failed / stopped / gone — fall through and start a fresh pod.
  }

  const session: LspSession = {
    key,
    userId,
    challengeId,
    ns: namespaceFor(userId),
    status: 'starting',
    error: null,
    createdAt: Date.now(),
    lastActivityAt: Date.now(),
    abort: new AbortController(),
    pythonPath: pythonImportPath(opts.files || {}, challengeId),
  };
  sessions.set(key, session);

  try {
    try {
      const poolAutoscale = require('./poolAutoscale');
      await poolAutoscale.ensurePoolAwake('linux');
    } catch (err: unknown) {
      // Surface capacity errors; continue only if ensure itself is unavailable.
      if (err && typeof err === 'object' && (err as { status?: number }).status) throw err;
      console.warn('[code-lab-lsp] poolAutoscale skipped:', err instanceof Error ? err.message : err);
    }
    await ensureNamespace(session.ns);
    await createPod(session.ns, challengeId, userId);
    session.pythonPath = await syncFiles(session.ns, opts.files || {}, session.abort.signal, challengeId);
    if (session.abort.signal.aborted) {
      throw runError(499, 'CANCELLED', 'LSP start cancelled.');
    }
    session.status = 'ready';
    touch(session);
    return publicSession(session);
  } catch (err: unknown) {
    session.status = 'error';
    session.error = err instanceof Error ? err.message : String(err);
    await deleteLspPod(session.ns).catch(() => undefined);
    sessions.delete(key);
    throw err;
  }
}

async function stopSession(userId: string, challengeId: string): Promise<Record<string, unknown>> {
  const key = sessionKey(sanitizeOwner(userId), challengeId);
  const session = sessions.get(key);
  if (!session) {
    return {
      challengeId,
      status: 'stopped',
      error: null,
    };
  }
  session.status = 'stopping';
  session.abort.abort();
  await deleteLspPod(session.ns).catch(() => undefined);
  sessions.delete(key);
  return {
    challengeId,
    status: 'stopped',
    error: null,
  };
}

async function syncSession(
  userId: string,
  challengeId: string,
  files: Record<string, string>,
): Promise<Record<string, unknown>> {
  const session = getSession(sanitizeOwner(userId), challengeId);
  if (!session || session.status !== 'ready') {
    throw runError(409, 'LSP_NOT_READY', 'Language server is not running. Turn it on first.');
  }
  session.pythonPath = await syncFiles(session.ns, files || {}, session.abort.signal, challengeId);
  touch(session);
  return publicSession(session);
}

function statusSession(userId: string, challengeId: string): Record<string, unknown> {
  const session = getSession(sanitizeOwner(userId), challengeId);
  if (!session) {
    return {
      challengeId,
      status: 'stopped',
      error: null,
      server: 'zuban',
      license: 'AGPL-3.0',
      notice: 'Language intelligence uses Zuban (AGPL-3.0). Source: https://github.com/zubanls/zuban',
      enabledForChallenge: challengeAllowsPythonLsp(challengeId),
    };
  }
  return {
    ...publicSession(session),
    enabledForChallenge: true,
  };
}

/**
 * Spawn `kubectl exec -i … zuban server` for the WebSocket stdio bridge.
 * Caller owns the child lifecycle.
 */
async function spawnZubanServer(
  userId: string,
  challengeId: string,
): Promise<{ child: ReturnType<typeof spawn>; session: LspSession }> {
  const session = getSession(sanitizeOwner(userId), challengeId);
  if (!session || session.status !== 'ready') {
    throw runError(409, 'LSP_NOT_READY', 'Language server pod is not ready.');
  }
  touch(session);
  const pythonPath = session.pythonPath || WORK;
  // Set PYTHONPATH at process start so sibling modules (travelbuddy/db.py → import db) resolve.
  const launch = [
    'export', `PYTHONPATH=${shellSingleQuote(pythonPath)}`,
    '&&', 'cd', WORK,
    '&&', 'exec', 'zuban', 'server',
  ].join(' ');
  const cmd = await k8s.controllerKubectlCommand([
    'exec', '-i', '-n', session.ns, POD, '-c', CONTAINER, '--',
    'bash', '-lc', launch,
  ]);
  const child = spawn('kubectl', cmd.args, {
    env: cmd.env,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  return { child, session };
}

function markActivity(userId: string, challengeId: string): void {
  const session = getSession(sanitizeOwner(userId), challengeId);
  if (session) touch(session);
}

async function reapIdle(): Promise<void> {
  const now = Date.now();
  for (const [key, session] of [...sessions.entries()]) {
    if (now - session.lastActivityAt < IDLE_MS) continue;
    console.log(`[code-lab-lsp] idle reap ${key}`);
    session.abort.abort();
    await deleteLspPod(session.ns).catch(() => undefined);
    sessions.delete(key);
  }
}

let reaperStarted = false;
function startIdleReaper(): void {
  if (reaperStarted) return;
  reaperStarted = true;
  setInterval(() => {
    void reapIdle();
  }, 30_000).unref();
}

module.exports = {
  challengeAllowsPythonLsp,
  startSession,
  stopSession,
  syncSession,
  statusSession,
  spawnZubanServer,
  markActivity,
  startIdleReaper,
  IMAGE,
  WORK,
};
