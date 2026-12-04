'use strict';

/**
 * Submit / watch / kill SparkApplication CRs via the same kubectl + kubeconfig
 * path Linux/Git labs use. Replaces HTTP calls to the Spark Platform API NLB.
 *
 * Still requires: Spark Operator + driver SA in SPARK_NAMESPACE, and
 * SPARK_HISTORY_UI_URL when learners need History links.
 */

const { runKubectl, kubectlOk } = require('./k8sCluster');

const NAMESPACE = String(process.env.SPARK_NAMESPACE || 'spark').trim() || 'spark';
const NODE_POOL = String(process.env.SPARK_NODE_POOL || 'spark-de').trim() || 'spark-de';
const SPARK_IMAGE = String(
  process.env.SPARK_IMAGE
  || '204098850303.dkr.ecr.ap-south-2.amazonaws.com/devlabs/spark:3.5.3-s3a-arm64',
).trim();
const SPARK_VERSION = String(process.env.SPARK_VERSION || '3.5.3').trim();
const DRIVER_SA = String(process.env.SPARK_DRIVER_SA || 'spark').trim() || 'spark';
const EVENT_LOG_DIR = String(
  process.env.SPARK_EVENT_LOG_DIR
  || `s3a://${process.env.S3_BUCKET || process.env.MINIO_BUCKET || 'devlabs-data'}/spark-events/`,
).trim();
const S3_ENDPOINT = String(
  process.env.SPARK_MINIO_ENDPOINT
  || process.env.S3_ENDPOINT
  || process.env.MINIO_ENDPOINT
  || 'https://s3.ap-south-2.amazonaws.com',
).trim();
const S3_ACCESS = String(
  process.env.SPARK_S3_ACCESS_KEY
  || process.env.AWS_ACCESS_KEY_ID
  || process.env.MINIO_ACCESS_KEY
  || '',
).trim();
const S3_SECRET = String(
  process.env.SPARK_S3_SECRET_KEY
  || process.env.AWS_SECRET_ACCESS_KEY
  || process.env.MINIO_SECRET_KEY
  || '',
).trim();
const S3A_SSL = String(process.env.SPARK_S3A_SSL || 'true').toLowerCase() !== 'false';
const S3A_PATH_STYLE = String(
  process.env.SPARK_S3A_PATH_STYLE
  || (process.env.S3_FORCE_PATH_STYLE === 'true' || process.env.MINIO_FORCE_PATH_STYLE === 'true'
    ? 'true'
    : 'false'),
).toLowerCase() === 'true';
const HISTORY_UI = String(process.env.SPARK_HISTORY_UI_URL || '').replace(/\/$/, '');
const HARD_TIMEOUT_ANN = 'spark-platform.devlabs/hard-timeout-seconds';
const MANAGED_LABEL = 'spark-platform.devlabs/managed-by';
const MANAGED_BY_VALUE = 'devlabs-app';
const DEFAULT_HARD_TIMEOUT = Math.min(
  7200,
  Math.max(30, Number(process.env.SPARK_JOB_HARD_TIMEOUT_SECONDS) || 600),
);
/**
 * Operator deletes the SparkApplication (and cascaded pods) this many seconds
 * after it reaches a terminal state. 0 disables TTL (eager delete + sweeper only).
 * Default 15 minutes.
 */
const DEFAULT_APP_TTL_SECONDS = 900;
const SWEEP_MS = Math.max(30_000, Number(process.env.SPARK_CLUSTER_SWEEP_MS) || 120_000);
const SWEEP_LIMIT = Math.min(200, Math.max(1, Number(process.env.SPARK_CLUSTER_SWEEP_LIMIT) || 50));

let sweepTimer: ReturnType<typeof setInterval> | null = null;

/** Seconds after terminal state before operator TTL fires; null = omit from CR. */
function appTtlSeconds(): number | null {
  const raw = process.env.SPARK_APP_TTL_SECONDS;
  if (raw != null && String(raw).trim() !== '') {
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) return DEFAULT_APP_TTL_SECONDS;
    if (n === 0) return null;
    return Math.min(86_400, Math.max(60, Math.trunc(n)));
  }
  return DEFAULT_APP_TTL_SECONDS;
}

export type SparkNodeTier = 'base' | 'elastic' | null;

export interface SparkJobSubmitOpts {
  name: string;
  user: string;
  mainApplicationFile: string;
  pythonVersion?: string;
  env?: Record<string, string>;
  sparkConf?: Record<string, string>;
  depsPyFiles?: string[];
  executorInstances: number;
  driverCores: number;
  driverMemory: string;
  executorCores: number;
  executorMemory: string;
  /**
   * K8s CPU request (e.g. "800m"). Spark still uses driverCores/executorCores for
   * parallelism; this is what the scheduler packs onto the node.
   */
  driverCoreRequest?: string;
  executorCoreRequest?: string;
  nodeTier?: SparkNodeTier;
  hardTimeoutSeconds?: number;
}

function clampTimeout(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return DEFAULT_HARD_TIMEOUT;
  return Math.min(7200, Math.max(30, Math.trunc(n)));
}

function envList(env: Record<string, string> | undefined): Array<{ name: string; value: string }> {
  return Object.entries(env || {}).map(([name, value]) => ({ name, value: String(value) }));
}

function defaultS3aSparkConf(): Record<string, string> {
  return {
    'spark.eventLog.enabled': 'true',
    'spark.eventLog.dir': EVENT_LOG_DIR,
    'spark.sql.shuffle.partitions': '8',
    'spark.sql.adaptive.enabled': 'true',
    'spark.hadoop.fs.s3a.endpoint': S3_ENDPOINT,
    'spark.hadoop.fs.s3a.access.key': S3_ACCESS,
    'spark.hadoop.fs.s3a.secret.key': S3_SECRET,
    'spark.hadoop.fs.s3a.path.style.access': S3A_PATH_STYLE ? 'true' : 'false',
    'spark.hadoop.fs.s3a.impl': 'org.apache.hadoop.fs.s3a.S3AFileSystem',
    'spark.hadoop.fs.s3a.connection.ssl.enabled': S3A_SSL ? 'true' : 'false',
  };
}

function defaultS3aHadoopConf(): Record<string, string> {
  return {
    'fs.s3a.endpoint': S3_ENDPOINT,
    'fs.s3a.access.key': S3_ACCESS,
    'fs.s3a.secret.key': S3_SECRET,
    'fs.s3a.path.style.access': S3A_PATH_STYLE ? 'true' : 'false',
    'fs.s3a.connection.ssl.enabled': S3A_SSL ? 'true' : 'false',
  };
}

function podScheduling(nodeTier?: SparkNodeTier): Record<string, unknown> {
  if (!NODE_POOL) return {};
  const selector: Record<string, string> = { 'devlabs.io/pool': NODE_POOL };
  if (nodeTier === 'base' || nodeTier === 'elastic') {
    selector['devlabs.io/tier'] = nodeTier;
  }
  return {
    nodeSelector: selector,
    tolerations: [
      {
        key: 'devlabs.io/pool',
        operator: 'Equal',
        value: NODE_POOL,
        effect: 'NoSchedule',
      },
    ],
  };
}

function buildSparkApplication(opts: SparkJobSubmitOpts): Record<string, unknown> {
  const name = String(opts.name || '').toLowerCase().trim();
  if (!/^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/.test(name) || name.length > 52) {
    throw Object.assign(new Error('job name must be a valid DNS-1123 label (max 52)'), { status: 400 });
  }
  if (!S3_ACCESS || !S3_SECRET) {
    throw Object.assign(
      new Error('S3 credentials missing for Spark jobs (AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY)'),
      { status: 503, code: 'LAB_ENV_UNAVAILABLE' },
    );
  }

  const timeout = clampTimeout(opts.hardTimeoutSeconds);
  const schedule = podScheduling(opts.nodeTier || null);
  const sparkConf: Record<string, string> = {
    ...defaultS3aSparkConf(),
    ...(opts.sparkConf || {}),
  };
  const hadoopConf: Record<string, string> = { ...defaultS3aHadoopConf() };
  if (opts.depsPyFiles?.length) {
    sparkConf['spark.submit.pyFiles'] = opts.depsPyFiles.join(',');
  }
  if (NODE_POOL) {
    sparkConf['spark.kubernetes.node.selector.devlabs.io/pool'] = NODE_POOL;
    if (opts.nodeTier === 'base' || opts.nodeTier === 'elastic') {
      sparkConf['spark.kubernetes.node.selector.devlabs.io/tier'] = opts.nodeTier;
    }
  }

  const env = envList(opts.env);
  const driver: Record<string, unknown> = {
    cores: opts.driverCores,
    memory: opts.driverMemory,
    serviceAccount: DRIVER_SA,
    labels: { 'spark-platform.devlabs/role': 'driver' },
    env,
    ...schedule,
  };
  if (opts.driverCoreRequest) driver.coreRequest = opts.driverCoreRequest;
  const executor: Record<string, unknown> = {
    cores: opts.executorCores,
    instances: opts.executorInstances,
    memory: opts.executorMemory,
    serviceAccount: DRIVER_SA,
    env,
    ...schedule,
  };
  if (opts.executorCoreRequest) executor.coreRequest = opts.executorCoreRequest;

  return {
    apiVersion: 'sparkoperator.k8s.io/v1beta2',
    kind: 'SparkApplication',
    metadata: {
      name,
      namespace: NAMESPACE,
      labels: {
        'spark-platform.devlabs/user': String(opts.user || 'anonymous').slice(0, 63),
        [MANAGED_LABEL]: MANAGED_BY_VALUE,
        'spark-platform.devlabs/type': 'Python',
      },
      annotations: {
        [HARD_TIMEOUT_ANN]: String(timeout),
      },
    },
    spec: {
      type: 'Python',
      pythonVersion: opts.pythonVersion || '3',
      mode: 'cluster',
      image: SPARK_IMAGE,
      imagePullPolicy: 'IfNotPresent',
      sparkVersion: SPARK_VERSION,
      mainApplicationFile: opts.mainApplicationFile,
      arguments: [] as string[],
      sparkConf,
      hadoopConf,
      driver,
      executor,
      restartPolicy: { type: 'Never' },
      ...((ttl) => (ttl != null ? { timeToLiveSeconds: ttl } : {}))(appTtlSeconds()),
    },
  };
}

function normalizeStatus(state: string | undefined | null): string {
  if (!state) return 'UNKNOWN';
  const mapping: Record<string, string> = {
    '': 'PENDING',
    SUBMITTED: 'SUBMITTED',
    RUNNING: 'RUNNING',
    COMPLETED: 'SUCCEEDED',
    FAILED: 'FAILED',
    SUBMISSION_FAILED: 'FAILED',
    PENDING_RERUN: 'PENDING',
    INVALIDATING: 'PENDING',
    SUCCEEDING: 'RUNNING',
    FAILING: 'RUNNING',
    UNKNOWN: 'UNKNOWN',
  };
  return mapping[state] || state;
}

function jobSummary(obj: Record<string, unknown>): Record<string, unknown> {
  const meta = (obj.metadata || {}) as Record<string, unknown>;
  const spec = (obj.spec || {}) as Record<string, unknown>;
  const status = (obj.status || {}) as Record<string, unknown>;
  const appState = (status.applicationState || {}) as Record<string, unknown>;
  const labels = (meta.labels || {}) as Record<string, string>;
  const annotations = (meta.annotations || {}) as Record<string, string>;
  const name = String(meta.name || '');
  const sparkAppId = status.sparkApplicationId ? String(status.sparkApplicationId) : null;
  const historyBase = HISTORY_UI;
  const historyApp = sparkAppId && historyBase ? `${historyBase}/history/${sparkAppId}` : null;
  const state = appState.state ? String(appState.state) : null;
  const hardTimeout = Number(annotations[HARD_TIMEOUT_ANN]) || DEFAULT_HARD_TIMEOUT;

  return {
    name,
    user: labels['spark-platform.devlabs/user'] || 'unknown',
    status: normalizeStatus(state),
    rawStatus: state,
    type: spec.type,
    attempts: status.executionAttempts || 0,
    start: status.lastSubmissionAttemptTime || null,
    finish: status.terminationTime || null,
    error: appState.errorMessage || null,
    mainClass: spec.mainClass || null,
    mainApplicationFile: spec.mainApplicationFile || null,
    createdAt: meta.creationTimestamp || null,
    applicationId: sparkAppId,
    hardTimeoutSeconds: hardTimeout,
    killedByWatcher: false,
    links: {
      history: historyBase || null,
      historyApp,
    },
  };
}

async function submitJob(opts: SparkJobSubmitOpts): Promise<Record<string, unknown>> {
  const manifest = buildSparkApplication(opts);
  const yaml = `${JSON.stringify(manifest, null, 2)}\n`;
  try {
    await kubectlOk(['apply', '-f', '-'], { input: yaml, timeoutMs: 60_000 });
  } catch (err: unknown) {
    const msg = (err as Error).message || String(err);
    throw Object.assign(
      new Error(`Failed to create SparkApplication via kubectl: ${msg}`),
      { status: 502 },
    );
  }
  return getJob(String(opts.name).toLowerCase());
}

async function getJob(name: string): Promise<Record<string, unknown>> {
  const r = await runKubectl([
    '-n', NAMESPACE,
    'get', 'sparkapplication', name,
    '-o', 'json',
  ], { timeoutMs: 30_000 });
  if (r.code !== 0) {
    const missing = /not found/i.test(r.stderr || r.stdout || '');
    throw Object.assign(
      new Error(missing ? `SparkApplication ${name} not found` : (r.stderr || r.stdout || 'kubectl get failed')),
      { status: missing ? 404 : 502 },
    );
  }
  let obj: Record<string, unknown>;
  try {
    obj = JSON.parse(r.stdout) as Record<string, unknown>;
  } catch {
    throw Object.assign(new Error('invalid SparkApplication JSON from kubectl'), { status: 502 });
  }
  return jobSummary(obj);
}

async function getJobRaw(name: string): Promise<Record<string, unknown> | null> {
  const r = await runKubectl([
    '-n', NAMESPACE,
    'get', 'sparkapplication', name,
    '-o', 'json',
  ], { timeoutMs: 30_000 });
  if (r.code !== 0) return null;
  try {
    return JSON.parse(r.stdout) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function deleteJob(name: string): Promise<void> {
  const r = await runKubectl([
    '-n', NAMESPACE,
    'delete', 'sparkapplication', name,
    '--ignore-not-found=true',
    '--wait=false',
  ], { timeoutMs: 60_000 });
  if (r.code !== 0) {
    throw Object.assign(new Error(r.stderr || r.stdout || 'kubectl delete failed'), { status: 502 });
  }
}

function parseK8sTime(raw: unknown): number | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * List App-managed SparkApplications (Run/Submit). Used by the cluster sweeper.
 */
async function listManagedSparkApplications(): Promise<Array<{
  name: string;
  state: string;
  terminationMs: number | null;
  createdMs: number | null;
}>> {
  const r = await runKubectl([
    '-n', NAMESPACE,
    'get', 'sparkapplication',
    '-l', `${MANAGED_LABEL}=${MANAGED_BY_VALUE}`,
    '-o', 'json',
  ], { timeoutMs: 60_000 });
  if (r.code !== 0) {
    throw Object.assign(new Error(r.stderr || r.stdout || 'kubectl get sparkapplication failed'), { status: 502 });
  }
  let doc: { items?: unknown[] };
  try {
    doc = JSON.parse(r.stdout) as { items?: unknown[] };
  } catch {
    return [];
  }
  const out: Array<{
    name: string;
    state: string;
    terminationMs: number | null;
    createdMs: number | null;
  }> = [];
  for (const raw of doc.items || []) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const meta = (item.metadata || {}) as Record<string, unknown>;
    const status = (item.status || {}) as Record<string, unknown>;
    const appState = (status.applicationState || {}) as Record<string, unknown>;
    const name = String(meta.name || '').trim();
    if (!name) continue;
    out.push({
      name,
      state: String(appState.state || status.applicationState || '').trim().toUpperCase(),
      terminationMs: parseK8sTime(status.terminationTime),
      createdMs: parseK8sTime(meta.creationTimestamp),
    });
  }
  return out;
}

/**
 * Delete managed SparkApplications that have been terminal longer than TTL.
 * Drains orphaned Completed/Error CRs when eager delete never ran.
 */
async function sweepTerminalSparkApplications(opts?: {
  olderThanSeconds?: number;
  limit?: number;
}): Promise<{ scanned: number; deleted: number }> {
  const ttlSec = opts?.olderThanSeconds
    ?? appTtlSeconds()
    ?? DEFAULT_APP_TTL_SECONDS;
  const limit = opts?.limit ?? SWEEP_LIMIT;
  let items: Awaited<ReturnType<typeof listManagedSparkApplications>>;
  try {
    items = await listManagedSparkApplications();
  } catch (err) {
    console.warn('[spark-cluster] sweep list failed:', (err as Error).message || err);
    return { scanned: 0, deleted: 0 };
  }
  const now = Date.now();
  const cutoff = ttlSec * 1000;
  let deleted = 0;
  for (const app of items) {
    if (deleted >= limit) break;
    // SUCCEEDING/FAILING are transitional — only delete fully terminal.
    if (app.state !== 'COMPLETED' && app.state !== 'FAILED' && app.state !== 'SUBMISSION_FAILED') {
      continue;
    }
    const endMs = app.terminationMs ?? app.createdMs;
    if (endMs == null || now - endMs < cutoff) continue;
    try {
      await deleteJob(app.name);
      deleted += 1;
    } catch (err) {
      console.warn(`[spark-cluster] sweep delete ${app.name}:`, (err as Error).message || err);
    }
  }
  if (deleted > 0) {
    console.log(`[spark-cluster] swept ${deleted}/${items.length} terminal SparkApplication(s) (ttl=${ttlSec}s)`);
  }
  return { scanned: items.length, deleted };
}

async function sweepOnce(): Promise<void> {
  await sweepTerminalSparkApplications().catch((err) => {
    console.warn('[spark-cluster] sweep failed:', (err as Error).message || err);
  });
}

function startClusterCleanupWatcher(): void {
  if (sweepTimer) return;
  const ttl = appTtlSeconds();
  console.log(
    `[spark-cluster] cleanup watcher on (ttl=${ttl == null ? 'off' : `${ttl}s`} sweep=${Math.round(SWEEP_MS / 1000)}s limit=${SWEEP_LIMIT})`,
  );
  // Drain existing backlog shortly after boot, then on an interval.
  setTimeout(() => { void sweepOnce(); }, 15_000).unref?.();
  sweepTimer = setInterval(() => {
    void sweepOnce();
  }, SWEEP_MS);
  if (typeof sweepTimer.unref === 'function') sweepTimer.unref();
}

function stopClusterCleanupWatcher(): void {
  if (!sweepTimer) return;
  clearInterval(sweepTimer);
  sweepTimer = null;
}

async function findDriverPod(jobName: string): Promise<string | null> {
  const r = await runKubectl([
    '-n', NAMESPACE,
    'get', 'pods',
    '-l', `sparkoperator.k8s.io/app-name=${jobName},spark-role=driver`,
    '-o', 'jsonpath={.items[0].metadata.name}',
  ], { timeoutMs: 20_000 });
  if (r.code === 0 && r.stdout.trim()) return r.stdout.trim();
  const r2 = await runKubectl([
    '-n', NAMESPACE,
    'get', 'pods',
    '-o', 'name',
  ], { timeoutMs: 20_000 });
  if (r2.code !== 0) return null;
  const prefix = `pod/${jobName}-driver`;
  const hit = r2.stdout.split(/\r?\n/).map((s: string) => s.trim()).find((s: string) => s.startsWith(prefix));
  return hit ? hit.replace(/^pod\//, '') : null;
}

async function getDriverLogs(jobName: string, tail: number = 200): Promise<{ status: number; text: string }> {
  const pod = await findDriverPod(jobName);
  if (!pod) {
    return { status: 202, text: 'Driver pod not ready yet…' };
  }
  const r = await runKubectl([
    '-n', NAMESPACE,
    'logs', pod,
    `--tail=${Math.min(5000, Math.max(1, tail))}`,
  ], { timeoutMs: 30_000 });
  if (r.code !== 0) {
    return { status: 202, text: (r.stderr || r.stdout || 'logs not available yet').trim() };
  }
  return { status: 200, text: r.stdout };
}

function historyUiUrl(): string | null {
  return HISTORY_UI || null;
}

function hardTimeoutFromJob(summary: Record<string, unknown> | null): number {
  const n = Number(summary?.hardTimeoutSeconds);
  return Number.isFinite(n) && n >= 30 ? n : DEFAULT_HARD_TIMEOUT;
}

module.exports = {
  NAMESPACE,
  NODE_POOL,
  MANAGED_LABEL,
  MANAGED_BY_VALUE,
  DEFAULT_APP_TTL_SECONDS,
  appTtlSeconds,
  submitJob,
  getJob,
  getJobRaw,
  deleteJob,
  listManagedSparkApplications,
  sweepTerminalSparkApplications,
  startClusterCleanupWatcher,
  stopClusterCleanupWatcher,
  getDriverLogs,
  historyUiUrl,
  hardTimeoutFromJob,
  buildSparkApplication,
};
