'use strict';

/**
 * Snapshot workspace → immutable job prefix, submit via Spark Platform API.
 */

import { createHash } from 'crypto';

const { v4: uuidv4 } = require('uuid');
const pool = require('../db/pool');
const { getObjectStore, normalizeKey } = require('./objectStore');
const workspaceStore = require('./workspaceStore');
const { gradeOutputAgainstSolution } = require('./sparkGrade');
const {
  parseScoringSpec,
  attachExecutionScore,
  scoreNeedsBackfill,
} = require('./sparkScore');

const BUCKET = process.env.MINIO_BUCKET || process.env.S3_BUCKET || 'devlabs-data';

/** Per user+challenge object-store retention (jobs/ + results/). Postgres rows stay. */
const KEEP_RUN_ARTIFACTS = 1;
const KEEP_SUBMIT_ARTIFACTS = 3;
/** Optional History Server base (browser link). Jobs themselves use kubeconfig. */
const HISTORY_UI_FALLBACK =
  (process.env.SPARK_HISTORY_UI_URL || '').replace(/\/$/, '') || null;
const sparkPlatformK8s = require('./sparkPlatformK8s');

/** Lazily filled from SPARK_HISTORY_UI_URL or Platform /api/config. */
let historyBaseCache: string | null = HISTORY_UI_FALLBACK;

export type SparkJobMode = 'run' | 'submit';

export interface SparkJobLimits {
  /** Driver cores (platform `driver_cores`). */
  driver?: number;
  /** Driver memory string, e.g. "1g" (platform `driver_memory`). */
  driverMemory?: string;
  executors?: number;
  executorCores?: number;
  executorMemory?: string;
  /** Playground trail / lab knobs: Adaptive Query Execution. */
  aqe?: boolean;
  /** spark.sql.shuffle.partitions */
  shufflePartitions?: number;
  /** spark.sql.adaptive.skewJoin.enabled */
  skewJoin?: boolean;
  /** spark.sql.autoBroadcastJoinThreshold (e.g. "-1", "10m"). */
  autoBroadcastJoinThreshold?: string;
  /** Wall-clock seconds from SparkApplication creation; platform watcher kills the job. */
  hardTimeoutSeconds?: number;
}

export interface SparkKnobDef {
  id?: string;
  conf?: string;
  default?: string;
  options?: Array<{ value?: string; label?: string }>;
}

export interface StartSparkJobOpts {
  session: {
    id: string;
    challengeId: string | null;
    userId?: string | null;
    workspacePrefix?: string | null;
    entrypoint?: string | null;
  };
  mode: SparkJobMode;
  /**
   * Direct INPUT_PATH (legacy / non-testcase challenges).
   * Ignored when testcasesPrefix + cases are provided.
   * A single testcase reads the canonical folder; multiple cases are staged.
   */
  inputPath?: string;
  businessDate: string;
  /** Author expected JSON, or testcases/ prefix for Parquet row-diff. */
  evalSolutionPath?: string;
  /** Canonical testcases/ prefix (s3a). */
  testcasesPrefix?: string;
  /** Case ids to run for this job (from runCases / submitCases). */
  cases?: string[];
  /** Row-diff keys for Parquet grading. */
  gradeKeys?: string[];
  /** json (default) → results/<id>/solution.json; parquet/csv → results/<id>/ */
  outputFormat?: 'json' | 'parquet' | 'csv';
  /** Optional products dimension path → env PRODUCTS_PATH. */
  productsPath?: string;
  /** Optional dimension path → env DIM_PATH (Helix Card Rails joins). */
  dimPath?: string;
  /** Fact path → env TXN_INPUT_PATH. */
  txnInputPath?: string;
  /** Rate-card path → env RATE_INPUT_PATH. */
  rateInputPath?: string;
  /** Events path → env INPUT_A_PATH. */
  eventsInputPath?: string;
  /** Catalog path → env INPUT_B_PATH. */
  catalogInputPath?: string;
  /** Per-challenge grader (s3a path to a Python script). */
  gradeScript?: string;
  /**
   * When true with testcasesPrefix+cases: stage input/ → INPUT_A_PATH and
   * input_b/ → INPUT_B_PATH (merge / dual-drop labs).
   */
  dualInput?: boolean;
  limits?: SparkJobLimits;
  /**
   * Learner knob overlay (conf key or knob id → value).
   * Scored labs only apply keys declared on the challenge's platformSpec.knobs.
   */
  sparkKnobs?: Record<string, string>;
  /** Override session entrypoint for this job (workspace-relative .py). */
  entrypoint?: string;
  /** Spark DE concept Checks answers (Submit). */
  checkAnswers?: Record<string, string>;
}

/**
 * Copy testcases/<id>/<folder>/*.parquet → destPrefix/<id>.parquet for one Spark read.
 */
async function stageTestcaseInputs(
  store: ReturnType<typeof getObjectStore>,
  testcasesPrefixS3a: string,
  caseIds: string[],
  destPrefixKey: string,
  folder: string = 'input',
): Promise<{ inputPathS3a: string; stagedFiles: number }> {
  const tcRoot = s3aToKeyLocal(testcasesPrefixS3a).replace(/\/?$/, '/');
  const destRoot = normalizeKey(destPrefixKey).replace(/\/?$/, '/');
  const folderName = (folder || 'input').replace(/^\/+|\/+$/g, '') || 'input';
  let stagedFiles = 0;

  for (const caseId of caseIds) {
    const srcPrefix = `${tcRoot}${caseId}/${folderName}/`;
    const keys = (await store.listKeys(srcPrefix)).filter(
      (k: string) => k.endsWith('.parquet') && !k.includes('_temporary'),
    );
    if (!keys.length) {
      throw Object.assign(
        new Error(`no input parquet for testcase ${caseId} under ${srcPrefix}`),
        { status: 400 },
      );
    }
    // One file per case keeps spark.read.parquet(dir) simple.
    const srcKey = keys.sort()[0];
    const destKey = `${destRoot}${caseId}.parquet`;
    await store.copyObject(srcKey, destKey);
    stagedFiles += 1;
  }

  await store.putObject(`${destRoot}_SUCCESS`, Buffer.from(''), 'text/plain');
  return { inputPathS3a: s3aKey(destRoot), stagedFiles };
}

function testcaseFolderS3a(
  testcasesPrefixS3a: string,
  caseId: string,
  folder: string = 'input',
): string {
  const tcRoot = s3aToKeyLocal(testcasesPrefixS3a).replace(/\/?$/, '/');
  const folderName = (folder || 'input').replace(/^\/+|\/+$/g, '') || 'input';
  return s3aKey(`${tcRoot}${caseId}/${folderName}/`);
}

/**
 * Drop old Run/Submit object-store trees for this workspace.
 * Keeps the newest Run and the newest N Submits. Grade rows in Postgres are not deleted.
 */
async function pruneWorkspaceJobArtifacts(opts: {
  root: string;
  challengeId: string;
  owner: string;
}): Promise<void> {
  const challengeId = String(opts.challengeId || '').trim();
  if (!challengeId || challengeId === 'spark-playground') return;

  const store = getObjectStore();
  const root = normalizeKey(opts.root).replace(/\/?$/, '');

  async function pruneMode(mode: SparkJobMode, keep: number): Promise<void> {
    const { rows } = await pool.query(
      `SELECT id FROM submissions
        WHERE challenge_id = $1 AND user_id = $2 AND mode = $3
        ORDER BY submitted_at DESC, id DESC`,
      [challengeId, opts.owner, mode],
    );
    const extra = rows.slice(keep);
    let deleted = 0;
    for (const row of extra) {
      const id = String(row.id);
      deleted += await store.deletePrefix(`${root}/jobs/${id}`);
      deleted += await store.deletePrefix(`${root}/results/${id}`);
      await store.purgeDeleteMarkers(`${root}/jobs/${id}/`);
      await store.purgeDeleteMarkers(`${root}/results/${id}/`);
    }
    if (extra.length) {
      console.log(
        `[spark-jobs] pruned ${extra.length} ${mode} job(s) for ${challengeId}/${opts.owner} `
        + `(kept ${keep}, objects=${deleted})`,
      );
    }
  }

  await pruneMode('run', KEEP_RUN_ARTIFACTS);
  await pruneMode('submit', KEEP_SUBMIT_ARTIFACTS);
}

function s3aToKeyLocal(s3aOrKey: string): string {
  const raw = String(s3aOrKey || '').trim();
  if (!raw) return '';
  const m = raw.match(/^s3a:\/\/[^/]+\/(.+)$/);
  return normalizeKey(m ? m[1] : raw.replace(/^\/+/, ''));
}

function workspaceRootFromPrefix(workspacePrefix: string): string {
  const p = normalizeKey(workspacePrefix).replace(/\/?$/, '');
  if (p.endsWith('/project')) return p.slice(0, -'/project'.length);
  return p;
}

function s3aKey(key: string): string {
  return `s3a://${BUCKET}/${normalizeKey(key)}`;
}

function dnsJobName(userId: string, jobId: string, mode: SparkJobMode): string {
  const user = (userId || 'anon').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'anon';
  const short = jobId.replace(/-/g, '').slice(0, 8);
  const prefix = mode === 'run' ? 'run' : 'sub';
  // max 52
  return `${prefix}-dps-${user}-${short}`.slice(0, 52);
}

type LabPlatformSpec = {
  limits?: SparkJobLimits;
  sparkConf?: Record<string, unknown>;
  knobs?: SparkKnobDef[];
  scoring?: unknown;
  txnInputPath?: string;
  rateInputPath?: string;
  runTxnInputPath?: string;
  runRateInputPath?: string;
  eventsInputPath?: string;
  catalogInputPath?: string;
  runEventsInputPath?: string;
  runCatalogInputPath?: string;
  runEvalPath?: string;
  evalSolutionPath?: string;
  dimPath?: string;
  productsPath?: string;
};

function safeWorkspacePy(raw: unknown, fallback: string): string {
  const fallbackSafe = String(fallback || 'src/main.py').replace(/^\/+/, '') || 'src/main.py';
  const t = String(raw || '')
    .trim()
    .replace(/^\/+/, '')
    .replace(/\\/g, '/');
  if (!t || t.includes('..') || t.endsWith('/') || t.length > 240) return fallbackSafe;
  if (!t.toLowerCase().endsWith('.py')) return fallbackSafe;
  return t;
}

function clampInt(n: unknown, min: number, max: number, fallback: number): number {
  const v = Number(n);
  if (!Number.isFinite(v)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(v)));
}

/** Run is a cheap functional sample — hard-killed after this many seconds. */
const RUN_HARD_TIMEOUT_SECONDS = 45;

function resolveHardTimeoutSeconds(
  mode: SparkJobMode,
  limits?: SparkJobLimits | null,
): number {
  // Run always hard-caps at 45s (lab pack limits do not apply).
  if (mode === 'run') return RUN_HARD_TIMEOUT_SECONDS;
  // Submit: lab packs may override; default 300s.
  return clampInt(limits?.hardTimeoutSeconds, 30, 7200, 300);
}

function parseSparkConfMap(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof k !== 'string' || !k.startsWith('spark.') || k.length > 128) continue;
    // K8s Spark Operator — yarn.* makes spark-submit take a Hadoop file-dist path.
    if (k.startsWith('spark.yarn.')) continue;
    if (v == null) continue;
    const s = String(v).trim();
    if (!s || s.length > 64) continue;
    out[k] = s;
  }
  return out;
}

function applyDeclaredKnobs(
  client: Record<string, string> | undefined,
  knobs: SparkKnobDef[] | undefined,
): Record<string, string> {
  if (!client || !knobs?.length) return {};
  const byConf = new Map<string, SparkKnobDef>();
  const byId = new Map<string, SparkKnobDef>();
  for (const def of knobs) {
    if (def?.conf) byConf.set(String(def.conf), def);
    if (def?.id) byId.set(String(def.id), def);
  }
  const out: Record<string, string> = {};
  for (const [key, rawVal] of Object.entries(client)) {
    const def = byConf.get(key) || byId.get(key);
    if (!def?.conf) continue;
    const allowed = (def.options || [])
      .map((o) => (o?.value != null ? String(o.value) : ''))
      .filter(Boolean);
    const v = String(rawVal);
    if (allowed.length && !allowed.includes(v)) continue;
    out[def.conf] = v;
  }
  return out;
}

async function loadLabPlatformSpec(challengeId: string | null | undefined): Promise<LabPlatformSpec | null> {
  if (!challengeId || challengeId === 'spark-playground') return null;
  try {
    const { loadChallengeMeta } = require('../challenges/minioChallengeAssets');
    const meta = await loadChallengeMeta(challengeId);
    if (meta?.platformSpec && typeof meta.platformSpec === 'object') {
      return meta.platformSpec as LabPlatformSpec;
    }
  } catch {
    /* fall through to catalog */
  }
  try {
    const loader = require('../challenges/loader');
    const c = loader.getChallenge(challengeId);
    if (c?.sparkPlatform && typeof c.sparkPlatform === 'object') {
      return c.sparkPlatform as LabPlatformSpec;
    }
  } catch {
    /* ignore */
  }
  return null;
}

async function scoreGradeForJob(
  jobId: string,
  grade: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const row = await getJobRow(jobId);
  if (!row) return grade;
  const spec = await loadLabPlatformSpec(String(row.challenge_id || ''));
  const scoring = parseScoringSpec(spec?.scoring);
  if (!scoring?.executionTime) return grade;
  const metrics = parseRunMetrics(row.run_metrics);
  const executionMs = metrics?.sparkJobsDurationMs ?? null;
  return attachExecutionScore(grade, scoring.executionTime, executionMs);
}

async function maybeRescoreExecution(jobId: string): Promise<void> {
  const row = await getJobRow(jobId);
  if (!row) return;
  const spec = await loadLabPlatformSpec(String(row.challenge_id || ''));
  const scoring = parseScoringSpec(spec?.scoring);
  if (!scoring?.executionTime) return;
  const metrics = parseRunMetrics(row.run_metrics);
  const executionMs = metrics?.sparkJobsDurationMs ?? null;
  let grade: Record<string, unknown> | null = null;
  if (row.grade_result && typeof row.grade_result === 'object') {
    grade = row.grade_result as Record<string, unknown>;
  } else if (typeof row.grade_result === 'string') {
    try { grade = JSON.parse(row.grade_result) as Record<string, unknown>; } catch { grade = null; }
  }
  if (!grade || !scoreNeedsBackfill(grade, executionMs, scoring.executionTime)) return;
  const next = attachExecutionScore(
    grade,
    scoring.executionTime,
    executionMs != null && executionMs > 0 ? executionMs : (grade.score as { executionMs?: number } | undefined)?.executionMs ?? null,
  );
  await pool.query(
    `UPDATE submissions SET grade_result=$2, updated_at=$3 WHERE id=$1`,
    [jobId, JSON.stringify(next), Date.now()],
  );
}

async function snapshotProject(
  projectPrefix: string,
  jobAppPrefix: string,
): Promise<{ files: number; pyRelPaths: string[] }> {
  const store = getObjectStore();
  const srcRoot = normalizeKey(projectPrefix).replace(/\/?$/, '/');
  const destRoot = normalizeKey(jobAppPrefix).replace(/\/?$/, '/');
  const keys = await store.listKeys(srcRoot);
  let files = 0;
  const pyRelPaths: string[] = [];
  for (const key of keys) {
    if (!key.startsWith(srcRoot)) continue;
    const rel = key.slice(srcRoot.length);
    if (!rel || rel.endsWith('/')) continue;
    await store.copyObject(key, `${destRoot}${rel}`);
    files += 1;
    if (rel.endsWith('.py')) pyRelPaths.push(rel);
  }
  return { files, pyRelPaths };
}

async function writeManifest(
  key: string,
  manifest: Record<string, unknown>,
): Promise<void> {
  const store = getObjectStore();
  await store.putObject(key, JSON.stringify(manifest, null, 2), 'application/json');
}

function mapPlatformStatus(status: string | undefined): string {
  const s = (status || '').toUpperCase();
  if (s === 'SUCCEEDED' || s === 'COMPLETED') return 'succeeded';
  if (s === 'FAILED' || s === 'SUBMISSION_FAILED') return 'failed';
  if (s === 'RUNNING' || s === 'SUCCEEDING' || s === 'FAILING') return 'running';
  if (s === 'SUBMITTED') return 'submitted';
  if (s === 'PENDING' || s === 'UNKNOWN' || !s) return 'queued';
  return 'queued';
}

function parsePlatformJob(raw: unknown): Record<string, unknown> | null {
  if (!raw) return null;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
  if (typeof raw === 'object') return raw as Record<string, unknown>;
  return null;
}

function parseJobLogs(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }
  return [];
}

/** Prefer Spark operator id; fall back to event-log path in driver logs. */
function extractApplicationIdFromLogs(logs: string[]): string | null {
  const text = logs.join('\n');
  const patterns = [
    /Logging events to file:[^\n]*\/(spark-[a-f0-9]+)(?:\.inprogress)?/i,
    /Application ID[:\s]+(spark-[a-z0-9]+)/i,
    /spark\.app\.id[=:\s]+(spark-[a-z0-9]+)/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m?.[1]) return m[1];
  }
  return null;
}

function mergeApplicationIdIntoPlatformJob(
  platformJob: Record<string, unknown> | null,
  applicationId: string | null,
): Record<string, unknown> | null {
  if (!platformJob || !applicationId) return platformJob;
  if (platformJob.applicationId === applicationId) return platformJob;
  const links = (platformJob.links && typeof platformJob.links === 'object')
    ? { ...(platformJob.links as Record<string, unknown>) }
    : {};
  const historyBase = String(
    links.history || historyBaseCache || HISTORY_UI_FALLBACK || '',
  ).replace(/\/$/, '');
  if (historyBase) {
    links.history = historyBase;
    links.historyApp = `${historyBase}/history/${applicationId}`;
  }
  return {
    ...platformJob,
    applicationId,
    links,
  };
}

/** Spark application id + History Server URL for debugging. */
function sparkDebugLinks(
  platformJob: unknown,
  logs: string[] = [],
): {
  applicationId: string | null;
  historyUrl: string | null;
  historyServerUrl: string | null;
} {
  const pj = parsePlatformJob(platformJob);
  const links = (pj?.links && typeof pj.links === 'object')
    ? (pj.links as Record<string, unknown>)
    : {};
  // Cache history base from any job payload we see.
  const fromLinks = String(links.history || '').replace(/\/$/, '');
  if (fromLinks && !historyBaseCache) historyBaseCache = fromLinks;

  const applicationId = String(
    pj?.applicationId || pj?.sparkApplicationId || pj?.appId || '',
  ).trim()
    || extractApplicationIdFromLogs(logs)
    || null;
  const historyServerUrl = String(
    links.history || historyBaseCache || HISTORY_UI_FALLBACK || '',
  ).replace(/\/$/, '') || null;
  const historyApp = String(links.historyApp || '').trim()
    || (applicationId && historyServerUrl
      ? `${historyServerUrl}/history/${encodeURIComponent(applicationId)}`
      : '');
  const historyUrl = historyApp || historyServerUrl;
  return { applicationId, historyUrl, historyServerUrl };
}

async function resolveHistoryBase(): Promise<string | null> {
  if (historyBaseCache) return historyBaseCache;
  const fromK8s = String(sparkPlatformK8s.historyUiUrl?.() || '').replace(/\/$/, '');
  if (fromK8s) historyBaseCache = fromK8s;
  else if (HISTORY_UI_FALLBACK) historyBaseCache = HISTORY_UI_FALLBACK;
  return historyBaseCache;
}

export interface SparkRunMetrics {
  /** First Spark job submit → last job complete (excludes image pull / pod setup). */
  sparkJobsDurationMs: number | null;
  /** History Server application attempt duration (includes SparkContext / executor register). */
  sparkAppDurationMs: number | null;
  sparkJobCount: number;
  fetchedAt: number;
}

/** Absolute epoch-ms marks for Progress tiles. Frozen once the job (and grade) settles. */
export interface SparkProgressTiming {
  submittedAt: number;
  waitAt: number | null;
  preExecAt: number | null;
  execAt: number | null;
  postExecAt: number | null;
  sparkDoneAt: number | null;
  checkAt: number | null;
  doneAt: number | null;
  frozen: boolean;
  durations: {
    submitMs: number;
    waitMs: number;
    preExecMs: number;
    execMs: number;
    postExecMs: number;
    checkMs: number | null;
    totalMs: number;
  } | null;
}

function parseRunMetrics(raw: unknown): SparkRunMetrics | null {
  if (!raw) return null;
  let obj: unknown = raw;
  if (typeof raw === 'string') {
    try { obj = JSON.parse(raw); } catch { return null; }
  }
  if (!obj || typeof obj !== 'object') return null;
  const m = obj as Record<string, unknown>;
  return {
    sparkJobsDurationMs:
      typeof m.sparkJobsDurationMs === 'number' ? m.sparkJobsDurationMs : null,
    sparkAppDurationMs:
      typeof m.sparkAppDurationMs === 'number' ? m.sparkAppDurationMs : null,
    sparkJobCount: typeof m.sparkJobCount === 'number' ? m.sparkJobCount : 0,
    fetchedAt: typeof m.fetchedAt === 'number' ? m.fetchedAt : 0,
  };
}

function numOrNull(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function parseProgressTiming(raw: unknown): SparkProgressTiming | null {
  if (!raw) return null;
  let obj: unknown = raw;
  if (typeof raw === 'string') {
    try { obj = JSON.parse(raw); } catch { return null; }
  }
  if (!obj || typeof obj !== 'object') return null;
  const m = obj as Record<string, unknown>;
  const submittedAt = numOrNull(m.submittedAt);
  if (submittedAt == null) return null;
  let durations: SparkProgressTiming['durations'] = null;
  if (m.durations && typeof m.durations === 'object') {
    const d = m.durations as Record<string, unknown>;
    durations = {
      submitMs: Number(d.submitMs) || 0,
      waitMs: Number(d.waitMs) || 0,
      preExecMs: Number(d.preExecMs) || 0,
      execMs: Number(d.execMs) || 0,
      postExecMs: Number(d.postExecMs) || 0,
      checkMs: numOrNull(d.checkMs),
      totalMs: Number(d.totalMs) || 0,
    };
  }
  return {
    submittedAt,
    waitAt: numOrNull(m.waitAt),
    preExecAt: numOrNull(m.preExecAt),
    execAt: numOrNull(m.execAt),
    postExecAt: numOrNull(m.postExecAt),
    sparkDoneAt: numOrNull(m.sparkDoneAt),
    checkAt: numOrNull(m.checkAt),
    doneAt: numOrNull(m.doneAt),
    frozen: m.frozen === true,
    durations,
  };
}

function emptyProgressTiming(submittedAt: number): SparkProgressTiming {
  return {
    submittedAt,
    waitAt: null,
    preExecAt: null,
    execAt: null,
    postExecAt: null,
    sparkDoneAt: null,
    checkAt: null,
    doneAt: null,
    frozen: false,
    durations: null,
  };
}

function computeProgressDurations(t: SparkProgressTiming): NonNullable<SparkProgressTiming['durations']> {
  const t0 = t.submittedAt;
  const wait = t.waitAt ?? t.preExecAt ?? t.sparkDoneAt ?? t0;
  const pre = t.preExecAt ?? t.execAt ?? t.sparkDoneAt ?? wait;
  const exec = t.execAt ?? t.postExecAt ?? t.sparkDoneAt ?? pre;
  const post = t.postExecAt ?? t.sparkDoneAt ?? exec;
  const sparkDone = t.sparkDoneAt ?? post;
  const done = t.doneAt ?? sparkDone;
  const checkStart = t.checkAt ?? sparkDone;
  return {
    submitMs: Math.max(0, wait - t0),
    waitMs: Math.max(0, pre - wait),
    preExecMs: Math.max(0, exec - pre),
    execMs: Math.max(0, post - exec),
    postExecMs: Math.max(0, sparkDone - post),
    checkMs: t.checkAt != null || (t.doneAt != null && t.doneAt > sparkDone)
      ? Math.max(0, done - checkStart)
      : null,
    totalMs: Math.max(0, done - t0),
  };
}

/**
 * Deterministic Progress marks from wall clocks + History metrics.
 * Never uses Spark driver log wall-clock stamps (timezone skew made Post exec huge).
 */
function deriveSettledProgressTiming(
  row: Record<string, unknown>,
  metrics: SparkRunMetrics | null,
): SparkProgressTiming {
  const t0 = Number(row.submitted_at) || Date.now();
  const sparkDone = Number(row.finished_at) || t0;
  const willGrade = row.grade_status != null;
  const gradedAt = row.graded_at != null ? Number(row.graded_at) : null;
  const doneAt = willGrade ? (gradedAt ?? sparkDone) : sparkDone;
  const jobsMs = metrics?.sparkJobsDurationMs ?? null;
  const appMs = metrics?.sparkAppDurationMs ?? null;
  const wall = Math.max(0, sparkDone - t0);

  let preExecAt: number;
  if (appMs != null && appMs > 0 && appMs <= wall + 5_000) {
    preExecAt = Math.max(t0, sparkDone - appMs);
  } else if (jobsMs != null && jobsMs > 0 && jobsMs < wall) {
    const pad = wall - jobsMs;
    preExecAt = t0 + Math.min(Math.floor(pad * 0.55), Math.floor(wall * 0.5));
  } else {
    preExecAt = t0 + Math.floor(wall * 0.35);
  }

  // Waiting owns the queue clock from submit; Submitted has no separate slice.
  const waitAt = t0;
  const sparkSpan = Math.max(0, sparkDone - preExecAt);

  let execAt: number;
  let postExecAt: number;
  if (jobsMs != null && jobsMs > 0 && jobsMs < sparkSpan) {
    const leftover = sparkSpan - jobsMs;
    execAt = preExecAt + leftover * 0.7;
    postExecAt = execAt + jobsMs;
  } else if (jobsMs != null && jobsMs > 0) {
    execAt = preExecAt;
    postExecAt = sparkDone;
  } else {
    execAt = preExecAt + sparkSpan * 0.2;
    postExecAt = preExecAt + sparkSpan * 0.9;
  }

  const timing: SparkProgressTiming = {
    submittedAt: t0,
    waitAt,
    preExecAt,
    execAt,
    postExecAt,
    sparkDoneAt: sparkDone,
    checkAt: willGrade ? sparkDone : null,
    doneAt,
    frozen: true,
    durations: null,
  };
  timing.durations = computeProgressDurations(timing);
  return timing;
}

function marksLookSane(t: SparkProgressTiming, sparkDone: number): boolean {
  const seq = [t.submittedAt, t.waitAt, t.preExecAt, t.execAt, t.postExecAt, t.sparkDoneAt ?? sparkDone]
    .filter((x): x is number => x != null);
  for (let i = 1; i < seq.length; i++) {
    if (seq[i] < seq[i - 1] - 50) return false;
  }
  if (t.sparkDoneAt != null && Math.abs(t.sparkDoneAt - sparkDone) > 30_000) return false;
  const wall = Math.max(0, sparkDone - t.submittedAt);
  const post = (t.sparkDoneAt ?? sparkDone) - (t.postExecAt ?? sparkDone);
  // Post exec should not dominate a short run (classic log-clock bug).
  if (wall > 0 && post > wall * 0.6 && post > 60_000) return false;
  return true;
}

async function saveProgressTiming(jobId: string, timing: SparkProgressTiming): Promise<void> {
  await pool.query(
    `UPDATE submissions SET progress_timing=$2, updated_at=$3 WHERE id=$1`,
    [jobId, JSON.stringify(timing), Date.now()],
  ).catch(() => {});
}

/**
 * Merge live phase stamps (server Date.now() on transitions). Never overwrite
 * an already-set mark, and never touch a frozen record.
 */
async function stampProgressTiming(
  jobId: string,
  patch: Partial<Pick<
    SparkProgressTiming,
    'waitAt' | 'preExecAt' | 'execAt' | 'postExecAt' | 'sparkDoneAt' | 'checkAt' | 'doneAt'
  >>,
): Promise<SparkProgressTiming | null> {
  const row = await getJobRow(jobId);
  if (!row) return null;
  const existing = parseProgressTiming(row.progress_timing)
    || emptyProgressTiming(Number(row.submitted_at) || Date.now());
  if (existing.frozen) return existing;

  let changed = false;
  const next: SparkProgressTiming = { ...existing };
  const apply = (key: keyof typeof patch, val: number | null | undefined): void => {
    if (val == null || next[key] != null) return;
    next[key] = val;
    changed = true;
  };
  apply('waitAt', patch.waitAt);
  apply('preExecAt', patch.preExecAt);
  apply('execAt', patch.execAt);
  apply('postExecAt', patch.postExecAt);
  apply('sparkDoneAt', patch.sparkDoneAt);
  apply('checkAt', patch.checkAt);
  apply('doneAt', patch.doneAt);
  if (!changed) return next;
  next.durations = null;
  next.frozen = false;
  await saveProgressTiming(jobId, next);
  return next;
}

/**
 * Freeze Progress timings once Spark (+ grade, if any) has settled.
 * Prefer sane live stamps; otherwise derive from wall + History metrics.
 */
async function ensureProgressTiming(jobId: string): Promise<SparkProgressTiming | null> {
  const row = await getJobRow(jobId);
  if (!row) return null;
  const existing = parseProgressTiming(row.progress_timing);
  if (existing?.frozen && existing.durations) return existing;

  const status = String(row.status || '');
  const isSparkTerminal = status === 'succeeded' || status === 'failed';
  if (!isSparkTerminal) return existing;

  const gradeStatus = row.grade_status != null ? String(row.grade_status) : null;
  const gradePending = gradeStatus === 'pending' || gradeStatus === 'grading';
  if (gradePending) {
    // Grade still running — keep marks live; stamp check/done later.
    if (existing && existing.sparkDoneAt == null && row.finished_at) {
      return stampProgressTiming(jobId, {
        sparkDoneAt: Number(row.finished_at),
        checkAt: Number(row.finished_at),
      });
    }
    return existing;
  }

  const metrics = parseRunMetrics(row.run_metrics);
  const sparkDone = Number(row.finished_at) || Number(row.submitted_at) || Date.now();
  let timing: SparkProgressTiming;

  if (existing && marksLookSane({
    ...existing,
    sparkDoneAt: existing.sparkDoneAt ?? sparkDone,
    doneAt: existing.doneAt
      ?? (row.graded_at != null ? Number(row.graded_at) : sparkDone),
  }, sparkDone)) {
    timing = {
      ...existing,
      sparkDoneAt: existing.sparkDoneAt ?? sparkDone,
      checkAt: gradeStatus != null
        ? (existing.checkAt ?? existing.sparkDoneAt ?? sparkDone)
        : null,
      doneAt: existing.doneAt
        ?? (row.graded_at != null ? Number(row.graded_at) : sparkDone),
      frozen: true,
      durations: null,
    };
    // Fill any missing mid marks from derive so durations partition cleanly.
    if (
      timing.waitAt == null
      || timing.preExecAt == null
      || timing.execAt == null
      || timing.postExecAt == null
    ) {
      const derived = deriveSettledProgressTiming(row, metrics);
      timing.waitAt = timing.waitAt ?? derived.waitAt;
      timing.preExecAt = timing.preExecAt ?? derived.preExecAt;
      timing.execAt = timing.execAt ?? derived.execAt;
      timing.postExecAt = timing.postExecAt ?? derived.postExecAt;
    }
  } else {
    timing = deriveSettledProgressTiming(row, metrics);
  }

  timing.durations = computeProgressDurations(timing);
  timing.frozen = true;
  await saveProgressTiming(jobId, timing);
  return timing;
}

function parseHistoryTime(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim()) {
    const asNum = Number(v);
    if (Number.isFinite(asNum) && asNum > 1e11) return asNum;
    // History Server often emits "...GMT" which Date.parse rejects — normalize to Z.
    const normalized = v.trim().replace(/GMT$/i, 'Z');
    const parsed = Date.parse(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

async function historyFetchJson(url: string): Promise<unknown | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Pull execution timing from Spark History Server.
 * Prefer jobs wall (first submit → last complete) over full app attempt duration —
 * that better excludes driver/executor image pull and K8s scheduling.
 */
async function fetchHistoryExecutionMetrics(
  applicationId: string,
): Promise<SparkRunMetrics | null> {
  const base = await resolveHistoryBase();
  if (!base || !applicationId) return null;
  const appEnc = encodeURIComponent(applicationId);

  let sparkAppDurationMs: number | null = null;
  const appJson = await historyFetchJson(`${base}/api/v1/applications/${appEnc}`);
  if (appJson && typeof appJson === 'object') {
    const attempts = (appJson as { attempts?: Array<Record<string, unknown>> }).attempts;
    const last = Array.isArray(attempts) && attempts.length
      ? attempts[attempts.length - 1]
      : null;
    if (last) {
      // Prefer epoch fields — string times are fine too; ignore duration <= 0 (incomplete).
      const start =
        (typeof last.startTimeEpoch === 'number' ? last.startTimeEpoch : null)
        ?? parseHistoryTime(last.startTime);
      const end =
        (typeof last.endTimeEpoch === 'number' ? last.endTimeEpoch : null)
        ?? parseHistoryTime(last.endTime);
      if (start != null && end != null && end > start) {
        sparkAppDurationMs = end - start;
      } else if (
        typeof last.duration === 'number'
        && Number.isFinite(last.duration)
        && last.duration > 0
      ) {
        sparkAppDurationMs = last.duration;
      }
    }
  }

  // Prefer /jobs (this History build rejects /{attempt}/jobs).
  let jobs: Array<Record<string, unknown>> = [];
  const jobUrls = [
    `${base}/api/v1/applications/${appEnc}/jobs`,
    `${base}/api/v1/applications/${appEnc}/1/jobs`,
    `${base}/api/v1/applications/${appEnc}/0/jobs`,
  ];
  for (const url of jobUrls) {
    const jobsJson = await historyFetchJson(url);
    if (Array.isArray(jobsJson) && jobsJson.length) {
      jobs = jobsJson as Array<Record<string, unknown>>;
      break;
    }
  }

  let sparkJobsDurationMs: number | null = null;
  const starts: number[] = [];
  const ends: number[] = [];
  for (const j of jobs) {
    const s = parseHistoryTime(j.submissionTime);
    const e = parseHistoryTime(j.completionTime);
    if (s != null) starts.push(s);
    if (e != null) ends.push(e);
  }
  if (starts.length && ends.length) {
    sparkJobsDurationMs = Math.max(...ends) - Math.min(...starts);
    if (sparkJobsDurationMs < 0) sparkJobsDurationMs = null;
  }

  if (sparkJobsDurationMs == null && sparkAppDurationMs == null) return null;
  return {
    sparkJobsDurationMs,
    sparkAppDurationMs,
    sparkJobCount: jobs.length,
    fetchedAt: Date.now(),
  };
}

async function ensureRunMetrics(jobId: string): Promise<SparkRunMetrics | null> {
  const row = await getJobRow(jobId);
  if (!row) return null;
  const existing = parseRunMetrics(row.run_metrics);
  const hasExec = existing?.sparkJobsDurationMs != null && existing.sparkJobsDurationMs > 0;
  const hasApp = existing?.sparkAppDurationMs != null && existing.sparkAppDurationMs > 0;
  // Retry when either metric is missing/zero — History can report duration 0 before
  // the attempt is fully closed even though jobs already completed.
  if (hasExec && hasApp) {
    return existing;
  }
  const status = String(row.status || '');
  if (status !== 'succeeded' && status !== 'failed') return existing;
  const debug = sparkDebugLinks(parsePlatformJob(row.platform_job), parseJobLogs(row.logs));
  if (!debug.applicationId) return existing;
  const metrics = await fetchHistoryExecutionMetrics(debug.applicationId);
  if (!metrics) return existing;
  const merged: SparkRunMetrics = {
    sparkJobsDurationMs:
      (metrics.sparkJobsDurationMs != null && metrics.sparkJobsDurationMs > 0
        ? metrics.sparkJobsDurationMs
        : existing?.sparkJobsDurationMs)
      ?? null,
    sparkAppDurationMs:
      (metrics.sparkAppDurationMs != null && metrics.sparkAppDurationMs > 0
        ? metrics.sparkAppDurationMs
        : existing?.sparkAppDurationMs)
      ?? null,
    sparkJobCount: metrics.sparkJobCount || existing?.sparkJobCount || 0,
    fetchedAt: Date.now(),
  };
  await pool.query(
    `UPDATE submissions SET run_metrics=$2, updated_at=$3 WHERE id=$1`,
    [jobId, JSON.stringify(merged), Date.now()],
  ).catch(() => {});
  return merged;
}

/** Pull applicationId / history links from SparkApplication + driver logs. */
async function enrichJobDebug(jobId: string): Promise<Record<string, unknown>> {
  await resolveHistoryBase();
  const row = await getJobRow(jobId);
  if (!row) return {};
  const logs = parseJobLogs(row.logs);
  let platformJob = parsePlatformJob(row.platform_job);
  const k8sName = String(row.k8s_name || '');
  if (k8sName) {
    try {
      platformJob = parsePlatformJob(await sparkPlatformK8s.getJob(k8sName));
    } catch {
      // keep last-known row
    }
  }
  const debug = sparkDebugLinks(platformJob, logs);
  platformJob = mergeApplicationIdIntoPlatformJob(platformJob, debug.applicationId);
  if (platformJob) {
    await pool.query(
      `UPDATE submissions SET platform_job=$2, updated_at=$3 WHERE id=$1`,
      [jobId, JSON.stringify(platformJob), Date.now()],
    ).catch(() => {});
  }
  return publicJob(await getJobRow(jobId));
}

async function startSparkJob(opts: StartSparkJobOpts): Promise<Record<string, unknown>> {
  await resolveHistoryBase();
  const { session, mode, businessDate } = opts;
  let productsPath = (opts.productsPath || '').trim();
  let dimPath = (opts.dimPath || '').trim();
  const dualInput = Boolean(opts.dualInput);
  let txnInputPath = (opts.txnInputPath || '').trim();
  let rateInputPath = (opts.rateInputPath || '').trim();
  let eventsInputPath = (opts.eventsInputPath || '').trim();
  let catalogInputPath = (opts.catalogInputPath || '').trim();
  const gradeScript = (opts.gradeScript || '').trim();
  const outputFormat =
    opts.outputFormat === 'parquet' || opts.outputFormat === 'csv'
      ? opts.outputFormat
      : 'json';
  const testcasesPrefix = (opts.testcasesPrefix || '').trim();
  const cases = Array.isArray(opts.cases)
    ? opts.cases.map(String).filter(Boolean)
    : [];
  const gradeKeys = Array.isArray(opts.gradeKeys)
    ? opts.gradeKeys.map(String).filter(Boolean)
    : ['transaction_id'];
  let evalSolutionPath = (opts.evalSolutionPath || '').trim();
  let inputPath = (opts.inputPath || '').trim();
  let inputAPath = '';
  let inputBPath = '';

  if (!session.workspacePrefix) {
    throw Object.assign(new Error('session has no workspacePrefix'), { status: 400 });
  }

  const jobId = uuidv4();
  const owner = workspaceStore.sanitizeOwner(session.userId || 'anonymous');
  const root = workspaceRootFromPrefix(session.workspacePrefix);
  const entrypoint = safeWorkspacePy(
    opts.entrypoint || session.entrypoint,
    session.entrypoint || 'src/main.py',
  );
  const projectPrefix = session.workspacePrefix;
  const jobAppPrefix = `${root}/jobs/${jobId}/app`;
  const manifestKey = `${root}/jobs/${jobId}/manifest.json`;
  const stagedInputPrefix = `${root}/jobs/${jobId}/staged-input`;
  const stagedInputBPrefix = `${root}/jobs/${jobId}/staged-input-b`;
  const outputPath =
    outputFormat === 'parquet' || outputFormat === 'csv'
      ? s3aKey(`${root}/results/${jobId}/`)
      : s3aKey(`${root}/results/${jobId}/solution.json`);
  const checkpointPath = s3aKey(`${root}/jobs/${jobId}/checkpoint/`);
  // Stable scratch dump for playground experiments (reuse across Runs).
  const playgroundDumpPath =
    session.challengeId === 'spark-playground'
      ? s3aKey(`${root}/dump/`)
      : null;
  const mainFile = s3aKey(`${jobAppPrefix}/${entrypoint}`);
  const k8sName = dnsJobName(owner, jobId, mode);

  const snap = await snapshotProject(projectPrefix, jobAppPrefix);
  const store = getObjectStore();
  const entryObj = await store.getObject(normalizeKey(`${jobAppPrefix}/${entrypoint}`));
  if (!entryObj) {
    throw Object.assign(
      new Error(`entrypoint not found in workspace: ${entrypoint}`),
      { status: 400 },
    );
  }

  let stagedFiles = 0;
  if (testcasesPrefix && cases.length) {
    if (dualInput) {
      const stagedA = await stageTestcaseInputs(
        store,
        testcasesPrefix,
        cases,
        stagedInputPrefix,
        'input',
      );
      const stagedB = await stageTestcaseInputs(
        store,
        testcasesPrefix,
        cases,
        stagedInputBPrefix,
        'input_b',
      );
      inputAPath = stagedA.inputPathS3a;
      inputBPath = stagedB.inputPathS3a;
      // Compat: INPUT_PATH points at side A for labs that only read one path by mistake.
      inputPath = inputAPath;
      stagedFiles = stagedA.stagedFiles + stagedB.stagedFiles;
    } else if (cases.length === 1) {
      // Single case: read the canonical drop. Do not copy it into the workspace.
      inputPath = testcaseFolderS3a(testcasesPrefix, cases[0], 'input');
      stagedFiles = 0;
    } else {
      const staged = await stageTestcaseInputs(
        store,
        testcasesPrefix,
        cases,
        stagedInputPrefix,
        'input',
      );
      inputPath = staged.inputPathS3a;
      stagedFiles = staged.stagedFiles;
    }
    // Grade against canonical testcases/ (per-case expected/).
    evalSolutionPath = testcasesPrefix;
  }

  const playgroundTrail = session.challengeId === 'spark-playground';
  const labSpec = playgroundTrail ? null : await loadLabPlatformSpec(session.challengeId);
  if (labSpec) {
    if (mode === 'run') {
      txnInputPath = String(labSpec.runTxnInputPath || labSpec.txnInputPath || txnInputPath).trim();
      rateInputPath = String(labSpec.runRateInputPath || labSpec.rateInputPath || rateInputPath).trim();
      eventsInputPath = String(
        labSpec.runEventsInputPath || labSpec.eventsInputPath || eventsInputPath,
      ).trim();
      catalogInputPath = String(
        labSpec.runCatalogInputPath || labSpec.catalogInputPath || catalogInputPath,
      ).trim();
    } else {
      txnInputPath = String(labSpec.txnInputPath || txnInputPath).trim();
      rateInputPath = String(labSpec.rateInputPath || rateInputPath).trim();
      eventsInputPath = String(labSpec.eventsInputPath || eventsInputPath).trim();
      catalogInputPath = String(labSpec.catalogInputPath || catalogInputPath).trim();
    }
    productsPath = String(labSpec.productsPath || productsPath).trim();
    dimPath = String(labSpec.dimPath || dimPath).trim();
    if (!testcasesPrefix) {
      if (mode === 'run') {
        evalSolutionPath = String(
          labSpec.runEvalPath || labSpec.evalSolutionPath || evalSolutionPath,
        ).trim();
      } else {
        evalSolutionPath = String(labSpec.evalSolutionPath || evalSolutionPath).trim();
      }
    }
  }

  if (eventsInputPath && catalogInputPath) {
    inputAPath = eventsInputPath;
    inputBPath = catalogInputPath;
  }

  const namedInputs =
    Boolean(txnInputPath && rateInputPath) || Boolean(eventsInputPath && catalogInputPath);
  if (!inputPath && !(inputAPath && inputBPath) && !playgroundTrail && !namedInputs) {
    throw Object.assign(
      new Error(
        'inputPath is required (or provide testcasesPrefix + cases, txnInputPath + rateInputPath, or eventsInputPath + catalogInputPath)',
      ),
      { status: 400 },
    );
  }

  const manifest = {
    jobId,
    mode,
    sessionId: session.id,
    challengeId: session.challengeId,
    userId: owner,
    entrypoint,
    businessDate,
    inputPath,
    outputPath,
    checkpointPath,
    outputFormat,
    evalSolutionPath: evalSolutionPath || null,
    testcasesPrefix: testcasesPrefix || null,
    cases,
    gradeKeys,
    stagedFiles,
    txnInputPath: txnInputPath || null,
    rateInputPath: rateInputPath || null,
    eventsInputPath: eventsInputPath || null,
    catalogInputPath: catalogInputPath || null,
    gradeScript: gradeScript || null,
    mainApplicationFile: mainFile,
    snapshotFiles: snap.files,
    k8sName,
    createdAt: Date.now(),
    contentFingerprint: createHash('sha256')
      .update(`${session.id}:${jobId}:${snap.files}:${entrypoint}`)
      .digest('hex')
      .slice(0, 16),
  };
  await writeManifest(manifestKey, manifest);

  // Playground is an experiment bench — allow a wider trail than scored labs.
  // Scored labs lock driver/executor size and fixed spark_conf from the challenge spec;
  // only declared knobs may overlay.
  //
  // Run vs Submit capacity (EKS spark-de):
  //   run    → warm t4g.small base (tier=base), tiny shape so it fits ~2 GiB
  //   submit → 1 driver + 2 executors on one Karpenter t4g.medium (tier=elastic).
  //            Spec shows Spark cores=1; K8s coreRequest is 500m so all 3 pods fit
  //            with DaemonSets (~1930m − ~180m DS ≥ 3×500m).
  const clientLimits = opts.limits;
  const lockedLimits = playgroundTrail ? clientLimits : (labSpec?.limits || clientLimits);
  const maxDriverCores = playgroundTrail ? 4 : 2;
  const maxExecutors = playgroundTrail ? 8 : 4;
  const maxExecutorCores = playgroundTrail ? 4 : 2;
  const runOnSmallBase = mode === 'run';
  const nodeTier = runOnSmallBase ? 'base' : 'elastic';
  let driverCores = clampInt(lockedLimits?.driver, 1, maxDriverCores, 1);
  let driverMemory = String(lockedLimits?.driverMemory || '1g');
  let executors = clampInt(lockedLimits?.executors, 1, maxExecutors, 2);
  let executorCores = clampInt(lockedLimits?.executorCores, 1, maxExecutorCores, 1);
  let executorMemory = String(lockedLimits?.executorMemory || '1g');
  /** K8s CPU request; Spark parallelism still uses *Cores above. */
  let driverCoreRequest: string | undefined;
  let executorCoreRequest: string | undefined;
  if (runOnSmallBase) {
    // Warm t4g.small base (~1.37 GiB allocatable). Spark UnifiedMemoryManager
    // requires heap ≥ ~450MB for *both* driver and executor (INVALID_*_MEMORY).
    // Floor both at 512m + 64m overhead ≈ 1.1 GiB total — one Run per small node.
    driverCores = 1;
    driverMemory = '512m';
    executors = 1;
    executorCores = 1;
    executorMemory = '512m';
    driverCoreRequest = '700m';
    executorCoreRequest = '700m';
  } else if (!playgroundTrail) {
    // Spec: 1 core × (1 driver + 2 executors). Pack onto one t4g.medium
    // (~1930m CPU / ~3.3Gi mem after DaemonSets ~180m). Spark cores stay 1.
    // 3×600m + 180m DS = 1980m > 1930m — that leftover Pending executor is
    // why Karpenter bought a second node. 500m×3 + DS fits; heap 900m + 64m
    // overhead ×3 fits memory (Spec still shows 1g).
    driverCores = 1;
    executors = 2;
    executorCores = 1;
    driverMemory = '900m';
    executorMemory = '900m';
    driverCoreRequest = '500m';
    executorCoreRequest = '500m';
  }
  const hardTimeoutSeconds = resolveHardTimeoutSeconds(mode, lockedLimits);

  // Do not attach sibling .py files as --py-files. Spark Platform maps those
  // to spark.yarn.dist.pyFiles; the submitter then opens s3a:// before
  // hadoop-aws is on its classpath (Ivy --packages) and dies with
  // ClassNotFoundException: S3AFileSystem. Alternate entrypoints
  // (naive_sol.py, versions/*.py) are the chosen main file, not deps.
  const depsPy: string[] = [];

  const sparkConf: Record<string, string> = {};
  if (playgroundTrail) {
    sparkConf['spark.sql.adaptive.enabled'] = clientLimits?.aqe === false ? 'false' : 'true';
    sparkConf['spark.sql.shuffle.partitions'] = String(
      Math.min(512, Math.max(1, Number(clientLimits?.shufflePartitions) || 8)),
    );
  } else {
    Object.assign(sparkConf, parseSparkConfMap(labSpec?.sparkConf));
    const specLimits = labSpec?.limits;
    if (sparkConf['spark.sql.adaptive.enabled'] == null && typeof specLimits?.aqe === 'boolean') {
      sparkConf['spark.sql.adaptive.enabled'] = specLimits.aqe ? 'true' : 'false';
    }
    if (sparkConf['spark.sql.shuffle.partitions'] == null && specLimits?.shufflePartitions != null) {
      sparkConf['spark.sql.shuffle.partitions'] = String(
        Math.min(512, Math.max(1, Number(specLimits.shufflePartitions) || 8)),
      );
    }
    if (
      sparkConf['spark.sql.adaptive.skewJoin.enabled'] == null
      && typeof specLimits?.skewJoin === 'boolean'
    ) {
      sparkConf['spark.sql.adaptive.skewJoin.enabled'] = specLimits.skewJoin ? 'true' : 'false';
    }
    if (
      sparkConf['spark.sql.autoBroadcastJoinThreshold'] == null
      && specLimits?.autoBroadcastJoinThreshold != null
      && String(specLimits.autoBroadcastJoinThreshold).trim()
    ) {
      sparkConf['spark.sql.autoBroadcastJoinThreshold'] = String(
        specLimits.autoBroadcastJoinThreshold,
      ).trim();
    }
    Object.assign(sparkConf, applyDeclaredKnobs(opts.sparkKnobs, labSpec?.knobs));
  }
  if (runOnSmallBase) {
    sparkConf['spark.driver.memoryOverhead'] = '64m';
    sparkConf['spark.executor.memoryOverhead'] = '64m';
    // Keep Spark "1 core" semantics but request less so 2 Runs co-schedule.
    sparkConf['spark.kubernetes.driver.request.cores'] = '250m';
    sparkConf['spark.kubernetes.executor.request.cores'] = '250m';
  } else if (!playgroundTrail) {
    // Default Spark overhead is max(384Mi, 10% heap). With 1g that is ~1.4Gi/pod;
    // three pods need a second medium. 64m overhead keeps Spec's 1g heap and
    // packs driver+2 executors on one t4g.medium (~3.3Gi allocatable).
    sparkConf['spark.driver.memoryOverhead'] = '64m';
    sparkConf['spark.executor.memoryOverhead'] = '64m';
  }

  const platformBody = {
    name: k8sName,
    user: owner,
    type: 'Python',
    main_application_file: mainFile,
    python_version: '3',
    executor_instances: executors,
    executor_cores: executorCores,
    executor_memory: executorMemory,
    driver_cores: driverCores,
    driver_memory: driverMemory,
    node_tier: nodeTier,
    deps_py_files: depsPy,
    hard_timeout_seconds: hardTimeoutSeconds,
    ...(Object.keys(sparkConf).length ? { spark_conf: sparkConf } : {}),
    env: {
      BUSINESS_DATE: businessDate,
      ...(inputPath ? { INPUT_PATH: inputPath } : {}),
      OUTPUT_PATH: outputPath,
      CHECKPOINT_PATH: checkpointPath,
      ...(playgroundDumpPath ? { DUMP_PATH: playgroundDumpPath } : {}),
      ...(productsPath && String(productsPath).trim()
        ? { PRODUCTS_PATH: String(productsPath).trim() }
        : {}),
      ...(dimPath && String(dimPath).trim()
        ? { DIM_PATH: String(dimPath).trim() }
        : {}),
      ...(txnInputPath ? { TXN_INPUT_PATH: txnInputPath } : {}),
      ...(rateInputPath ? { RATE_INPUT_PATH: rateInputPath } : {}),
      ...(inputAPath && inputBPath
        ? { INPUT_A_PATH: inputAPath, INPUT_B_PATH: inputBPath }
        : {}),
      ...(playgroundTrail
        ? {
            SPARK_AQE: clientLimits?.aqe === false ? 'false' : 'true',
            SPARK_SHUFFLE_PARTITIONS: String(
              Math.min(512, Math.max(1, Number(clientLimits?.shufflePartitions) || 8)),
            ),
          }
        : {}),
    },
  };

  const submittedAt = Date.now();
  const gradeStatus = playgroundTrail ? null : 'pending';
  const checkAnswers =
    opts.checkAnswers && typeof opts.checkAnswers === 'object' && !Array.isArray(opts.checkAnswers)
      ? Object.fromEntries(
        Object.entries(opts.checkAnswers)
          .filter(([, v]) => typeof v === 'string')
          .map(([k, v]) => [k, String(v).trim()]),
      )
      : null;
  await pool.query(
    `INSERT INTO submissions
       (id, session_id, challenge_id, user_id, mode, k8s_name, status,
        entrypoint, input_path, output_path, report_path, results_path, app_prefix,
        manifest_key, platform_job, error, logs, grade_status, submitted_at, updated_at,
        progress_timing, check_answers)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22)`,
    [
      jobId,
      session.id,
      session.challengeId,
      owner,
      mode,
      k8sName,
      'submitted',
      entrypoint,
      inputPath,
      outputPath,
      null,
      evalSolutionPath || null,
      jobAppPrefix,
      manifestKey,
      null,
      null,
      JSON.stringify([
        'Snapshot written',
        cases.length
          ? stagedFiles
            ? `Staged ${stagedFiles} testcase input file(s): ${cases.join(', ')}`
            : `INPUT_PATH=${inputPath}`
          : inputPath
            ? 'Using provided INPUT_PATH'
            : 'No INPUT_PATH — job must use paths from code',
        ...(playgroundDumpPath ? [`DUMP_PATH=${playgroundDumpPath}`] : []),
        `CHECKPOINT_PATH=${checkpointPath}`,
        `Submitting ${k8sName}…`,
        mode === 'submit'
          ? 'Submit mode — will row-diff against each testcase expected/ when Spark succeeds'
          : 'Run mode — functional check on the Run sample only (not a final submission)',
      ]),
      gradeStatus,
      submittedAt,
      submittedAt,
      JSON.stringify(emptyProgressTiming(submittedAt)),
      checkAnswers ? JSON.stringify(checkAnswers) : null,
    ],
  );

  try {
    await pruneWorkspaceJobArtifacts({
      root,
      challengeId: String(session.challengeId || ''),
      owner,
    });
  } catch (err) {
    console.warn('[spark-jobs] artifact prune failed:', err);
  }

  // DE Platform jobs schedule onto pool=spark-de (SPARK_NODE_POOL).
  // Run → tier=base (warm small); Submit → tier=elastic (Karpenter medium).
  const jobLogLines: string[] = [
    'Snapshot written',
    cases.length
      ? stagedFiles
        ? `Staged ${stagedFiles} testcase input file(s): ${cases.join(', ')}`
        : `INPUT_PATH=${inputPath}`
      : inputPath
        ? 'Using provided INPUT_PATH'
        : 'No INPUT_PATH — job must use paths from code',
    ...(playgroundDumpPath ? [`DUMP_PATH=${playgroundDumpPath}`] : []),
    `CHECKPOINT_PATH=${checkpointPath}`,
  ];
  const pushJobLog = async (line: string) => {
    jobLogLines.push(line);
    try {
      await pool.query(
        `UPDATE submissions SET logs=$2, updated_at=$3 WHERE id=$1`,
        [jobId, JSON.stringify(jobLogLines), Date.now()],
      );
    } catch {
      /* best-effort UI progress */
    }
  };

  try {
    const poolAutoscale = require('./poolAutoscale');
    await pushJobLog('Waking lab machines…');
    await poolAutoscale.ensurePoolAwake('spark-de', {
      onPhase: (msg: string) => {
        // Keep pool/instance details out of learner-facing Run/Submit logs.
        const safe = String(msg || '').replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
        if (safe) void pushJobLog(safe.endsWith('…') || safe.endsWith('...') ? safe : `${safe}…`);
      },
    });
    await pushJobLog('Submitting job…');
  } catch (err: unknown) {
    const code = (err as { code?: string }).code;
    const status = (err as { status?: number }).status || 503;
    const msg =
      (err as Error).message
      || 'The machines that run DE Spark labs are offline right now.';
    await pool.query(
      `UPDATE submissions SET status='failed', error=$2, logs=$3, updated_at=$4 WHERE id=$1`,
      [jobId, msg, JSON.stringify([...jobLogLines, msg]), Date.now()],
    );
    throw Object.assign(new Error(msg), {
      status,
      code: code || 'LAB_ENV_UNAVAILABLE',
    });
  }

  let platformJob: unknown = null;
  try {
    platformJob = await sparkPlatformK8s.submitJob({
      name: platformBody.name,
      user: platformBody.user,
      mainApplicationFile: platformBody.main_application_file,
      pythonVersion: platformBody.python_version,
      env: platformBody.env,
      sparkConf: (platformBody as { spark_conf?: Record<string, string> }).spark_conf,
      depsPyFiles: platformBody.deps_py_files,
      executorInstances: platformBody.executor_instances,
      driverCores: platformBody.driver_cores,
      driverMemory: platformBody.driver_memory,
      executorCores: platformBody.executor_cores,
      executorMemory: platformBody.executor_memory,
      driverCoreRequest,
      executorCoreRequest,
      nodeTier: platformBody.node_tier as 'base' | 'elastic' | null,
      hardTimeoutSeconds: platformBody.hard_timeout_seconds,
    });
    await pool.query(
      `UPDATE submissions
          SET status=$2, platform_job=$3, logs=$4, updated_at=$5
        WHERE id=$1`,
      [
        jobId,
        mapPlatformStatus((platformJob as { status?: string })?.status),
        JSON.stringify(platformJob),
        JSON.stringify([
          ...jobLogLines,
          `Submitted ${k8sName}`,
          mode === 'submit'
            ? 'Submit mode — will evaluate against expected output when Spark succeeds'
            : 'Run mode — functional check on the Run sample only (not a final submission)',
        ]),
        Date.now(),
      ],
    );
  } catch (e: unknown) {
    if ((e as { status?: number }).status === 502) throw e;
    if ((e as { code?: string }).code === 'LAB_ENV_UNAVAILABLE') throw e;
    const msg = (e as Error).message || 'Failed to submit SparkApplication';
    await pool.query(
      `UPDATE submissions SET status='failed', error=$2, updated_at=$3 WHERE id=$1`,
      [jobId, msg, Date.now()],
    );
    throw Object.assign(new Error(msg), { status: (e as { status?: number }).status || 502 });
  }

  return publicJob(await getJobRow(jobId));
}

async function getJobRow(jobId: string): Promise<Record<string, unknown> | null> {
  const { rows } = await pool.query(`SELECT * FROM submissions WHERE id = $1`, [jobId]);
  return rows[0] || null;
}

function publicJob(row: Record<string, unknown> | null): Record<string, unknown> {
  if (!row) return {};
  const logs = parseJobLogs(row.logs);
  let gradeResult: unknown = row.grade_result;
  if (typeof gradeResult === 'string') {
    try { gradeResult = JSON.parse(gradeResult); } catch { gradeResult = null; }
  }
  const platformJob = parsePlatformJob(row.platform_job);
  const debug = sparkDebugLinks(platformJob, logs);
  const runMetrics = parseRunMetrics(row.run_metrics);
  const progressTiming = parseProgressTiming(row.progress_timing);
  const wallMs =
    row.finished_at && row.submitted_at
      ? Math.max(0, Number(row.finished_at) - Number(row.submitted_at))
      : null;
  return {
    id: row.id,
    sessionId: row.session_id,
    mode: row.mode,
    name: row.k8s_name,
    status: row.status,
    entrypoint: row.entrypoint,
    inputPath: row.input_path,
    outputPath: row.output_path,
    reportPath: row.report_path || null,
    evalSolutionPath: row.results_path,
    resultsPath: row.results_path,
    appPrefix: row.app_prefix,
    error: row.error,
    logs,
    gradeStatus: row.grade_status || null,
    gradeResult: gradeResult || null,
    gradedAt: row.graded_at ? Number(row.graded_at) : null,
    submittedAt: Number(row.submitted_at) || null,
    finishedAt: row.finished_at ? Number(row.finished_at) : null,
    wallDurationMs: wallMs,
    /** Prefer this — Spark jobs wall from History (excludes image pull / pod setup). */
    executionDurationMs: runMetrics?.sparkJobsDurationMs ?? null,
    sparkAppDurationMs: runMetrics?.sparkAppDurationMs ?? null,
    sparkJobCount: runMetrics?.sparkJobCount ?? null,
    runMetrics,
    /** Progress tiles — frozen durations once settled; live marks while running. */
    progressTiming,
    applicationId: debug.applicationId,
    historyUrl: debug.historyUrl,
    historyServerUrl: debug.historyServerUrl,
    platformJob,
  };
}

async function maybeGradeJob(jobId: string): Promise<void> {
  const row = await getJobRow(jobId);
  if (!row) return;
  const mode = String(row.mode || '');
  const challengeId = String(row.challenge_id || '');
  if (challengeId === 'spark-playground') return;
  if (mode !== 'submit' && mode !== 'run') return;
  const gradeKind = mode === 'run' ? 'preview' : 'submission';
  if (String(row.status) !== 'succeeded') {
    if (String(row.status) === 'failed' && row.grade_status === 'pending') {
      const sparkErr = String(row.error || '').trim();
      const timedOut = /hard threshold has reached/i.test(sparkErr);
      const summary = timedOut
        ? sparkErr
        : (sparkErr || 'Spark application failed');
      const failedGrade = await scoreGradeForJob(jobId, {
        passed: false,
        kind: gradeKind,
        summary,
        checks: [{
          id: 'spark_status',
          label: timedOut ? 'Finished within hard time limit' : 'Spark application succeeded',
          passed: false,
          detail: sparkErr || undefined,
        }],
        gradedAt: Date.now(),
      });
      await pool.query(
        `UPDATE submissions
            SET grade_status='failed',
                grade_result=$2,
                graded_at=$3,
                updated_at=$3
          WHERE id=$1`,
        [jobId, JSON.stringify(failedGrade), Date.now()],
      );
    }
    return;
  }
  if (row.grade_status === 'passed' || row.grade_status === 'failed') return;
  if (!row.results_path) {
    await pool.query(
      `UPDATE submissions
          SET grade_status='failed',
              grade_result=$2,
              graded_at=$3,
              updated_at=$3
        WHERE id=$1`,
      [
        jobId,
        JSON.stringify({
          passed: false,
          kind: gradeKind,
          summary: 'No expected/eval path configured for challenge',
          checks: [],
          gradedAt: Date.now(),
        }),
        Date.now(),
      ],
    );
    return;
  }

  await pool.query(
    `UPDATE submissions SET grade_status='grading', updated_at=$2 WHERE id=$1`,
    [jobId, Date.now()],
  );

  try {
    let gradeCases: string[] | undefined;
    let gradeKeys: string[] | undefined;
    let gradeScript: string | undefined;
    try {
      const manBuf = row.manifest_key
        ? await getObjectStore().getObject(normalizeKey(String(row.manifest_key)))
        : null;
      if (manBuf) {
        const man = JSON.parse(manBuf.toString('utf8')) as {
          cases?: string[];
          gradeKeys?: string[];
          gradeScript?: string;
        };
        if (Array.isArray(man.cases) && man.cases.length) gradeCases = man.cases.map(String);
        if (Array.isArray(man.gradeKeys) && man.gradeKeys.length) {
          gradeKeys = man.gradeKeys.map(String);
        }
        if (typeof man.gradeScript === 'string' && man.gradeScript.trim()) {
          gradeScript = man.gradeScript.trim();
        }
      }
    } catch {
      /* fall back to directory-style expected/ */
    }

    const rawGrade = await gradeOutputAgainstSolution({
      candidateOutputS3a: String(row.output_path),
      evalSolutionS3a: String(row.results_path),
      kind: gradeKind,
      sparkSucceeded: true,
      gradeCases,
      gradeKeys,
      gradeScript,
    });
    const grade = mode === 'run'
      ? rawGrade
      : await scoreGradeForJob(jobId, rawGrade);
    const lines = (() => {
      try {
        return typeof row.logs === 'string' ? JSON.parse(row.logs as string) : (row.logs as string[]) || [];
      } catch {
        return [];
      }
    })() as string[];
    const gradeLines = [
      '',
      '── Evaluation ──',
      grade.summary,
      ...grade.checks.map(
        (c: { passed: boolean; label: string; detail?: string; skipped?: boolean }) =>
          `${c.skipped ? '–' : c.passed ? '✓' : '✗'} ${c.label}${c.detail ? ` (${c.detail})` : ''}`,
      ),
    ];
    await pool.query(
      `UPDATE submissions
          SET grade_status=$2,
              grade_result=$3,
              graded_at=$4,
              logs=$5,
              updated_at=$4
        WHERE id=$1`,
      [
        jobId,
        grade.passed ? 'passed' : 'failed',
        JSON.stringify(grade),
        grade.gradedAt,
        JSON.stringify([...lines, ...gradeLines].slice(-400)),
      ],
    );
  } catch (e: unknown) {
    const msg = (e as Error).message || 'grading failed';
    await pool.query(
      `UPDATE submissions
          SET grade_status='failed',
              grade_result=$2,
              graded_at=$3,
              updated_at=$3
        WHERE id=$1`,
      [
        jobId,
        JSON.stringify({
          passed: false,
          kind: gradeKind,
          summary: msg,
          checks: [{ id: 'grader', label: 'Evaluation ran', passed: false, detail: msg }],
          gradedAt: Date.now(),
        }),
        Date.now(),
      ],
    );
  }
}

const KILLED_BY_USER = 'Killed by user';

/**
 * Delete the SparkApplication CR (and driver pod) once the job has settled and
 * we have persisted logs / metrics / grade / progress. Idempotent via
 * platform_job.clusterCleanedAt. Same for Run and Submit.
 */
async function maybeCleanupClusterJob(jobId: string): Promise<void> {
  const row = await getJobRow(jobId);
  if (!row) return;
  const status = String(row.status || '');
  if (status !== 'succeeded' && status !== 'failed') return;

  const gradeStatus = row.grade_status != null ? String(row.grade_status) : null;
  if (gradeStatus === 'pending' || gradeStatus === 'grading') return;

  const prev = parsePlatformJob(row.platform_job) || {};
  if (prev.clusterCleanedAt) return;

  const k8sName = String(row.k8s_name || '').trim();
  if (!k8sName) {
    await pool.query(
      `UPDATE submissions SET platform_job=$2, updated_at=$3 WHERE id=$1`,
      [jobId, JSON.stringify({ ...prev, clusterCleanedAt: Date.now() }), Date.now()],
    ).catch(() => {});
    return;
  }

  try {
    await sparkPlatformK8s.deleteJob(k8sName);
  } catch (err) {
    console.warn(`[spark-jobs] cluster cleanup ${k8sName}:`, (err as Error).message || err);
    return;
  }

  await pool.query(
    `UPDATE submissions SET platform_job=$2, updated_at=$3 WHERE id=$1`,
    [
      jobId,
      JSON.stringify({ ...prev, clusterCleanedAt: Date.now() }),
      Date.now(),
    ],
  ).catch(() => {});
}

async function killSparkJob(
  jobId: string,
  sessionId: string,
): Promise<Record<string, unknown>> {
  const row = await getJobRow(jobId);
  if (!row || String(row.session_id) !== sessionId) {
    throw Object.assign(new Error('job not found'), { status: 404 });
  }
  const status = String(row.status || '');
  if (status === 'succeeded' || status === 'failed') {
    return publicJob(row);
  }

  const k8sName = String(row.k8s_name || '').trim();
  if (k8sName) {
    try {
      await sparkPlatformK8s.deleteJob(k8sName);
    } catch {
      /* Cluster unreachable — still settle the row so the UI is not stuck. */
    }
  }

  const now = Date.now();
  const prev = parsePlatformJob(row.platform_job) || {};
  const merged = {
    ...prev,
    status: 'FAILED',
    rawStatus: 'FAILED',
    finish: new Date(now).toISOString(),
    error: KILLED_BY_USER,
    clusterCleanedAt: k8sName ? now : prev.clusterCleanedAt,
  };
  await pool.query(
    `UPDATE submissions
        SET status='failed',
            error=$2,
            finished_at=COALESCE(finished_at, $3),
            platform_job=$4,
            updated_at=$3
      WHERE id=$1`,
    [jobId, KILLED_BY_USER, now, JSON.stringify(merged)],
  );
  await maybeGradeJob(jobId);
  await ensureProgressTiming(jobId).catch(() => null);
  await maybeCleanupClusterJob(jobId).catch(() => null);
  return publicJob(await getJobRow(jobId));
}

async function refreshJobFromPlatform(jobId: string): Promise<Record<string, unknown>> {
  await resolveHistoryBase();
  const row = await getJobRow(jobId);
  if (!row) {
    throw Object.assign(new Error('job not found'), { status: 404 });
  }
  const k8sName = String(row.k8s_name);
  try {
    let pjRaw: Record<string, unknown> | null = null;
    try {
      pjRaw = await sparkPlatformK8s.getJob(k8sName);
    } catch (err: unknown) {
      if ((err as { status?: number }).status === 404) {
        const current = String(row.status || '');
        if (current !== 'succeeded' && current !== 'failed') {
          await pool.query(
            `UPDATE submissions
                SET status='failed',
                    error=COALESCE(error, $2),
                    finished_at=COALESCE(finished_at, $3),
                    updated_at=$3
              WHERE id=$1`,
            [jobId, 'Hard threshold has reached so killing this Job', Date.now()],
          );
        }
      } else {
        throw err;
      }
    }

    if (pjRaw) {
      // App-side hard timeout (replaces Platform API watcher).
      const timeoutSec = sparkPlatformK8s.hardTimeoutFromJob(pjRaw);
      const submittedAt = Number(row.submitted_at) || 0;
      const statusNow = mapPlatformStatus(String(pjRaw.status || ''));
      let watcherOn = true;
      try {
        const adminSettings = require('../admin/settings');
        watcherOn = await adminSettings.getSparkJobWatcherEnabled();
      } catch {
        watcherOn = true;
      }
      if (
        watcherOn
        && submittedAt
        && statusNow !== 'succeeded'
        && statusNow !== 'failed'
        && Date.now() - submittedAt > timeoutSec * 1000
      ) {
        try { await sparkPlatformK8s.deleteJob(k8sName); } catch { /* best-effort */ }
        await pool.query(
          `UPDATE submissions
              SET status='failed',
                  error=$2,
                  finished_at=COALESCE(finished_at, $3),
                  platform_job=$4,
                  updated_at=$3
            WHERE id=$1`,
          [
            jobId,
            'Hard threshold has reached so killing this Job',
            Date.now(),
            JSON.stringify({
              ...pjRaw,
              status: 'FAILED',
              rawStatus: 'FAILED',
              error: 'Hard threshold has reached so killing this Job',
              killedByWatcher: true,
              clusterCleanedAt: Date.now(),
            }),
          ],
        );
      } else {
        const status = statusNow;
        const finished =
          status === 'succeeded' || status === 'failed' ? Date.now() : null;
        const prev = parsePlatformJob(row.platform_job);
        const prevId = String(prev?.applicationId || prev?.sparkApplicationId || '').trim() || null;
        const merged = mergeApplicationIdIntoPlatformJob(pjRaw, prevId);
        let nextLogs: string[] | null = null;
        const stampNow = Date.now();
        // Anchor waitAt to submitted_at (not poll time). Stamping Date.now() on
        // the first queued poll made the Waiting tile jump backwards after 1–4s.
        const submittedAt = Number(row.submitted_at) || stampNow;
        if (status === 'queued') {
          const existing = parseJobLogs(row.logs);
          const waitLine = 'Waiting for resources…';
          if (!existing.some((l) => /^Waiting for resources/i.test(l))) {
            nextLogs = [...existing, waitLine].slice(-400);
          }
          await stampProgressTiming(jobId, { waitAt: submittedAt });
        } else if (status === 'running') {
          const existing = parseJobLogs(row.logs);
          if (!existing.some((l) => /^Running on cluster/i.test(l))) {
            nextLogs = [...existing, 'Running on cluster…'].slice(-400);
          }
          await stampProgressTiming(jobId, {
            waitAt: submittedAt,
            preExecAt: stampNow,
          });
        } else if (status === 'succeeded' || status === 'failed') {
          const finishAt = finished || stampNow;
          await stampProgressTiming(jobId, {
            sparkDoneAt: finishAt,
            checkAt: row.grade_status != null ? finishAt : undefined,
          });
        }
        await pool.query(
          `UPDATE submissions
              SET status=$2, platform_job=$3, error=COALESCE($4, error),
                  finished_at=COALESCE($5, finished_at),
                  logs=COALESCE($7, logs),
                  updated_at=$6
            WHERE id=$1`,
          [
            jobId,
            status,
            JSON.stringify(merged || pjRaw),
            pjRaw.error ? String(pjRaw.error) : null,
            finished,
            Date.now(),
            nextLogs ? JSON.stringify(nextLogs) : null,
          ],
        );
      }
    }

    const logsRes = await sparkPlatformK8s.getDriverLogs(k8sName, 200);
    if (logsRes.text != null && logsRes.status < 500) {
      const fresh = await getJobRow(jobId);
      const lines = String(logsRes.text).split(/\r\n|\n|\r/).filter(Boolean);
      const existing = parseJobLogs(fresh?.logs);
      const header = existing.filter(
        (l) =>
          l.startsWith('Snapshot')
          || l.startsWith('Submitted')
          || l.startsWith('mainApplication')
          || l.startsWith('Submit mode')
          || l.startsWith('Run mode')
          || l.startsWith('Waking')
          || l.startsWith('Submitting job')
          || l.startsWith('Waiting for resources')
          || l.startsWith('Running on cluster')
          || l.startsWith('── Evaluation')
          || l.startsWith('✓')
          || l.startsWith('✗')
          || l.startsWith('Passed')
          || l.startsWith('Failed'),
      );
      const evalIdx = existing.findIndex((l) => l.startsWith('── Evaluation'));
      const preservedEval = evalIdx >= 0 ? existing.slice(evalIdx) : [];
      const nextLogs = [
        ...header.filter((l) => !l.startsWith('──') && !l.startsWith('✓') && !l.startsWith('✗') && !l.startsWith('Passed') && !l.startsWith('Failed')),
        ...lines,
        ...preservedEval,
      ].slice(-400);
      const appId = sparkDebugLinks(fresh?.platform_job, nextLogs).applicationId;
      const pj = mergeApplicationIdIntoPlatformJob(parsePlatformJob(fresh?.platform_job), appId);
      await pool.query(
        `UPDATE submissions SET logs=$2, platform_job=COALESCE($3, platform_job), updated_at=$4 WHERE id=$1`,
        [
          jobId,
          JSON.stringify(nextLogs),
          pj ? JSON.stringify(pj) : null,
          Date.now(),
        ],
      );

      // Live phase marks from log *content* (not log wall-clock timestamps).
      const joined = nextLogs.join('\n');
      const stillRunning = String(fresh?.status || '') === 'running';
      if (stillRunning) {
        const markNow = Date.now();
        if (/DAGScheduler:\s*Submitting|Starting job\b/i.test(joined)) {
          await stampProgressTiming(jobId, { execAt: markNow });
        }
        if (/Successfully stopped SparkContext|Shutdown hook called|Stopping SparkContext/i.test(joined)) {
          await stampProgressTiming(jobId, { postExecAt: markNow });
        }
      }
    }
  } catch (_e) {
    // Cluster unreachable — return last known row
  }

  await ensureRunMetrics(jobId);
  await maybeGradeJob(jobId);
  const settled = await getJobRow(jobId);
  if (settled && (String(settled.status) === 'succeeded' || String(settled.status) === 'failed')) {
    await ensureRunMetrics(jobId);
    await maybeRescoreExecution(jobId);
    // Stamp grade completion marks, then freeze Progress durations.
    const gs = settled.grade_status != null ? String(settled.grade_status) : null;
    if (gs === 'passed' || gs === 'failed') {
      const doneAt = settled.graded_at != null ? Number(settled.graded_at) : Date.now();
      await stampProgressTiming(jobId, {
        sparkDoneAt: settled.finished_at != null ? Number(settled.finished_at) : doneAt,
        checkAt: settled.finished_at != null ? Number(settled.finished_at) : doneAt,
        doneAt,
      });
    }
    await ensureProgressTiming(jobId);
    // Drop CR + driver pod once logs/metrics/grade/progress are persisted.
    await maybeCleanupClusterJob(jobId);
  }
  return publicJob(await getJobRow(jobId));
}

async function listJobsForSession(sessionId: string): Promise<Record<string, unknown>[]> {
  await resolveHistoryBase();
  const { rows } = await pool.query(
    `SELECT * FROM submissions WHERE session_id = $1 ORDER BY submitted_at DESC LIMIT 50`,
    [sessionId],
  );
  // Backfill History metrics + freeze Progress timings for recent settled jobs.
  const toEnrich = (rows as Record<string, unknown>[])
    .filter((r) => {
      const st = String(r.status || '');
      if (st !== 'succeeded' && st !== 'failed') return false;
      const m = parseRunMetrics(r.run_metrics);
      const pt = parseProgressTiming(r.progress_timing);
      const needsMetrics = !(m?.sparkJobsDurationMs != null || m?.sparkAppDurationMs != null);
      const needsTiming = !(pt?.frozen && pt.durations);
      return needsMetrics || needsTiming;
    })
    .slice(0, 8);
  await Promise.all(toEnrich.map(async (r) => {
    const id = String(r.id);
    await ensureRunMetrics(id).catch(() => null);
    await ensureProgressTiming(id).catch(() => null);
  }));
  const fresh = toEnrich.length
    ? (await pool.query(
      `SELECT * FROM submissions WHERE session_id = $1 ORDER BY submitted_at DESC LIMIT 50`,
      [sessionId],
    )).rows
    : rows;
  return (fresh as Record<string, unknown>[]).map((r) => publicJob(r));
}

async function listSubmissionsForSession(sessionId: string): Promise<Record<string, unknown>[]> {
  await resolveHistoryBase();
  const { rows } = await pool.query(
    `SELECT * FROM submissions
       WHERE session_id = $1 AND mode = 'submit'
       ORDER BY submitted_at DESC LIMIT 50`,
    [sessionId],
  );
  const enriched = await Promise.all(
    (rows as Record<string, unknown>[]).slice(0, 20).map(async (r) => {
      const id = String(r.id);
      const status = String(r.status || '');
      if (status === 'succeeded' || status === 'failed') {
        await ensureRunMetrics(id).catch(() => null);
        await maybeRescoreExecution(id).catch(() => null);
        await ensureProgressTiming(id).catch(() => null);
      }
      const fresh = (await getJobRow(id)) || r;
      const pub = publicJob(fresh);
      if (pub.applicationId) return pub;
      return enrichJobDebug(id);
    }),
  );
  // Any beyond the enrich cap (unlikely at LIMIT 50 with slice 20): map as-is.
  const rest = (rows as Record<string, unknown>[]).slice(20).map((r) => publicJob(r));
  return [...enriched, ...rest];
}

const SNAPSHOT_TEXT_EXT = new Set([
  'py', 'md', 'txt', 'json', 'yml', 'yaml', 'sql', 'sh', 'toml',
  'cfg', 'ini', 'xml', 'csv', 'r', 'scala', 'java', 'js', 'ts', 'properties',
]);

async function listJobAppFiles(
  jobId: string,
  sessionId: string,
): Promise<{ jobId: string; name: string; entrypoint: string; files: Record<string, string> }> {
  const row = await getJobRow(jobId);
  if (!row || String(row.session_id) !== sessionId) {
    throw Object.assign(new Error('job not found'), { status: 404 });
  }
  const prefix = normalizeKey(String(row.app_prefix || '')).replace(/\/?$/, '/');
  if (!prefix || prefix === '/') {
    throw Object.assign(new Error('submission snapshot not found'), { status: 404 });
  }
  const store = getObjectStore();
  const keys = await store.listKeys(prefix);
  const files: Record<string, string> = {};
  let n = 0;
  for (const key of keys) {
    if (!key.startsWith(prefix) || key.endsWith('/')) continue;
    const rel = key.slice(prefix.length);
    if (!rel || rel.includes('__pycache__') || rel.endsWith('.pyc') || rel.endsWith('.crc')) continue;
    const ext = (rel.split('.').pop() || '').toLowerCase();
    if (ext && !SNAPSHOT_TEXT_EXT.has(ext)) continue;
    if (n >= 40) break;
    const buf = await store.getObject(key);
    if (!buf || buf.length > 512 * 1024 || buf.includes(0)) continue;
    files[rel] = buf.toString('utf8');
    n += 1;
  }
  return {
    jobId: String(row.id),
    name: String(row.k8s_name || row.id),
    entrypoint: String(row.entrypoint || 'src/main.py').replace(/^\/+/, ''),
    files,
  };
}

module.exports = {
  startSparkJob,
  refreshJobFromPlatform,
  killSparkJob,
  listJobsForSession,
  listSubmissionsForSession,
  listJobAppFiles,
  getJobRow,
  publicJob,
  maybeGradeJob,
  enrichJobDebug,
};
