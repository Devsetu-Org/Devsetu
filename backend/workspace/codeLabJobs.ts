'use strict';

/**
 * Code-lab Run/Submit jobs for Software Engineering HTTP & APIs (and similar).
 *
 * Reuses the projects-lab ephemeral runner on the Linux pool (same as project
 * modules): sync workspace → make test → stream logs → tear down.
 *
 * Progress phases are written into the log stream so the Spark-DE–shaped UI
 * can show Waiting for resources → Pre exec → Execution → ….
 */

const fs = require('fs');
const path = require('path');

const pool = require('../db/pool');
const projectsRun = require('./projectsRun');
const { labPackDir } = require('../challenges/labTypes');
const { sanitizeOwner } = require('./workspaceStore');

type JobMeta = {
  challengeId: string;
  mode: 'run' | 'submit';
  userId: string;
  language: string | null;
  preamble: string;
};

/** In-memory job metadata (projectsRun only stores persistId). */
const jobMeta = new Map<string, JobMeta>();
/** Submission rows already written for a run id. */
const recordedSubmissions = new Set<string>();

type StarterResult = {
  language: string;
  languages: string[];
  defaultLanguage: string;
  entryFile: string;
  files: Record<string, string>;
  /** True when this language may opt into on-demand ZubanLS for the lab. */
  lspAvailable: boolean;
  /** Workspace paths the IDE must not let the learner edit. */
  readOnlyFiles: string[];
};

function runError(status: number, code: string, message: string): Error {
  return Object.assign(new Error(message), { status, code });
}

function walkFiles(dir: string, prefix: string, out: Record<string, string>): void {
  if (!fs.existsSync(dir)) return;
  for (const name of fs.readdirSync(dir)) {
    if (name === '.' || name === '..') continue;
    // Keep bytecode / caches out of the IDE tree.
    if (name === '__pycache__' || name === '.pytest_cache' || name === 'node_modules') continue;
    if (name.endsWith('.pyc') || name.endsWith('.pyo')) continue;
    const full = path.join(dir, name);
    const rel = prefix ? `${prefix}/${name}` : name;
    const st = fs.statSync(full);
    if (st.isDirectory()) walkFiles(full, rel, out);
    else if (st.isFile() && st.size <= 512 * 1024) {
      out[rel.replace(/\\/g, '/')] = fs.readFileSync(full, 'utf8');
    }
  }
}

function packLanguages(challengeId: string): { languages: string[]; defaultLanguage: string } {
  const packsDir = path.join(__dirname, '../challenges/packs');
  const packFile = path.join(packsDir, `${challengeId}.json`);
  let defaultLanguage = 'python';
  let languages: string[] = ['python', 'go'];
  try {
    const raw = JSON.parse(fs.readFileSync(packFile, 'utf8'));
    const spec = raw.platformSpec || {};
    if (Array.isArray(spec.languages) && spec.languages.length) {
      languages = spec.languages.map(String);
    }
    if (spec.defaultLanguage) defaultLanguage = String(spec.defaultLanguage);
  } catch {
    /* use defaults */
  }
  if (!languages.includes(defaultLanguage)) {
    defaultLanguage = languages[0] || 'python';
  }
  return { languages, defaultLanguage };
}

function resolveLanguage(challengeId: string, requested?: string | null): string {
  const { languages, defaultLanguage } = packLanguages(challengeId);
  const lang = String(requested || defaultLanguage).trim() || defaultLanguage;
  if (!languages.includes(lang)) {
    throw runError(400, 'BAD_LANGUAGE', `Language must be one of: ${languages.join(', ')}`);
  }
  return lang;
}

/** Load planted starter for the editor (variant tree + lab README). */
function loadStarter(challengeId: string, requestedLang?: string | null): StarterResult {
  const { languages, defaultLanguage } = packLanguages(challengeId);
  const lang = resolveLanguage(challengeId, requestedLang);
  const labDir = labPackDir(challengeId);
  const variantRoot = path.join(labDir, 'variants', lang);
  if (!fs.existsSync(variantRoot)) {
    throw runError(404, 'NO_STARTER', `No starter variant for language "${lang}".`);
  }
  const files: Record<string, string> = {};
  walkFiles(variantRoot, '', files);

  // Lab README for the IDE (not the LANGUAGE marker — that stays runner-only).
  const readmePath = path.join(labDir, 'README.md');
  if (fs.existsSync(readmePath)) {
    files['README.md'] = fs.readFileSync(readmePath, 'utf8');
  }
  delete files.LANGUAGE;

  let lspPython = false;
  let requiresLsp = false;
  let readOnlyFiles: string[] = [];
  try {
    const packFile = path.join(__dirname, '../challenges/packs', `${challengeId}.json`);
    const raw = JSON.parse(fs.readFileSync(packFile, 'utf8'));
    const panel = String(raw?.play?.panelId || '');
    // HTTP & APIs + Databases always ship with language intelligence.
    requiresLsp = panel === 'http-apis' || panel === 'databases';
    lspPython = requiresLsp || Boolean(raw?.platformSpec?.codeLab?.lsp?.python);
    const fromPack = raw?.platformSpec?.codeLab?.readOnlyFiles;
    if (Array.isArray(fromPack)) {
      readOnlyFiles = fromPack.map((p: unknown) => String(p || '').trim()).filter(Boolean);
    }
    // HTTP TravelBuddy store is always planted read-only when present.
    if (panel === 'http-apis' && files['travelbuddy/db.py'] && !readOnlyFiles.includes('travelbuddy/db.py')) {
      readOnlyFiles = [...readOnlyFiles, 'travelbuddy/db.py'];
    }
  } catch {
    lspPython = false;
  }

  if (requiresLsp && lang !== 'python') {
    throw runError(
      500,
      'LSP_REQUIRED',
      'HTTP & APIs and Databases labs require Python language intelligence.',
    );
  }

  return {
    language: lang,
    languages,
    defaultLanguage,
    entryFile: pickEntryFile(challengeId, lang, files),
    files,
    lspAvailable: lspPython && lang === 'python',
    readOnlyFiles: readOnlyFiles.filter((p) => files[p] != null),
  };
}

function packEntryHint(challengeId: string): string | null {
  try {
    const packFile = path.join(__dirname, '../challenges/packs', `${challengeId}.json`);
    const raw = JSON.parse(fs.readFileSync(packFile, 'utf8'));
    const entry = raw?.platformSpec?.codeLab?.entryFile;
    return entry ? String(entry) : null;
  } catch {
    return null;
  }
}

/** Prefer pack entryFile (language-adjusted), else language main module, else README. */
function pickEntryFile(challengeId: string, lang: string, files: Record<string, string>): string {
  const hint = packEntryHint(challengeId);
  if (hint) {
    const adjusted =
      lang === 'go'
        ? hint.replace(/main\.py$/, 'main.go')
        : hint.replace(/main\.go$/, 'main.py');
    if (files[adjusted]) return adjusted;
    if (files[hint]) return hint;
  }
  const mains = Object.keys(files)
    .filter((k) => /(^|\/)main\.(py|go)$/.test(k))
    .sort();
  if (lang === 'go') {
    const goMain = mains.find((k) => k.endsWith('main.go'));
    if (goMain) return goMain;
  }
  if (lang === 'python') {
    const pyMain = mains.find((k) => k.endsWith('main.py'));
    if (pyMain) return pyMain;
  }
  if (mains[0]) return mains[0];
  if (files['README.md']) return 'README.md';
  const keys = Object.keys(files).sort();
  return keys[0] || 'README.md';
}

/** Default code-lab Makefile when the pack's file is missing from the image. */
const CODE_LAB_MAKEFILE =
  '.PHONY: test\n'
  + 'test:\n'
  + '\tbash ./verify.sh\n';

/** Merge learner workspace with runner Makefile/verify.sh from the lab pack. */
function withRunnerFiles(
  challengeId: string,
  learnerFiles: Record<string, string>,
  language?: string | null,
): Record<string, string> {
  const labDir = labPackDir(challengeId);
  const runnerDir = path.join(labDir, 'runner');
  const files = { ...learnerFiles };
  walkFiles(runnerDir, '', files);
  // Older backend images dropped Makefiles (no extension) from dist/. Inject
  // the standard code-lab target so `make test` still reaches verify.sh.
  if (!files.Makefile && !files.makefile && !files.GNUmakefile) {
    if (files['verify.sh']) {
      files.Makefile = CODE_LAB_MAKEFILE;
    } else {
      throw runError(
        500,
        'NO_RUNNER',
        `Code-lab runner is incomplete for ${challengeId} (missing Makefile/verify.sh).`,
      );
    }
  }
  // LANGUAGE is runner-only (not shown in the editor tree).
  const lang = resolveLanguage(challengeId, language || null);
  files.LANGUAGE = `${lang}\n`;
  return files;
}

function startJob(opts: {
  userId: string;
  challengeId: string;
  mode: 'run' | 'submit';
  language?: string | null;
  files: Record<string, string>;
}): { job: Record<string, unknown> } {
  const challengeId = String(opts.challengeId || '');
  if (!challengeId) throw runError(400, 'NO_CHALLENGE', 'challengeId is required');
  if (!opts.files || typeof opts.files !== 'object') {
    throw runError(400, 'NO_FILES', 'files object is required');
  }

  const files = withRunnerFiles(challengeId, opts.files, opts.language);

  const preamble =
    `MODE ${opts.mode}\n`
    + `PHASE wait\n`
    + 'Waiting for resources…\n';

  // projectsRun owns the pod lifecycle; we prefix mode for the UI.
  const started = projectsRun.startRun({
    userId: opts.userId,
    persistId: `code-lab:${challengeId}:${opts.mode}`,
    files,
    commands: ['make test'],
  });

  // Prefix logs with phase so Progress drawer can pick them up immediately.
  // projectsRun already started; prepend via a tiny note in returned snapshot.
  const run = started.run as { id: string; logs?: string; [k: string]: unknown };
  const language = opts.language != null ? String(opts.language) : null;
  jobMeta.set(String(run.id), {
    challengeId,
    mode: opts.mode,
    userId: sanitizeOwner(opts.userId || ''),
    language,
    preamble,
  });

  // Persist submit outcomes so Play shelf / profile mark the lab solved.
  void projectsRun.whenSettled(String(run.id)).then(async (settled: Record<string, unknown> | null) => {
    if (!settled) return;
    try {
      await ensureSubmissionRecorded(String(run.id), settled);
    } catch (err) {
      console.warn(
        `[code-lab] submission record failed for ${run.id}:`,
        (err as Error).message || err,
      );
    }
  });

  return {
    job: {
      ...run,
      mode: opts.mode,
      challengeId,
      logs: `${preamble}${run.logs || ''}`,
      gradeStatus: opts.mode === 'submit' || opts.mode === 'run' ? 'pending' : null,
    },
  };
}

function gradeStatusFor(status: string | undefined): string | null {
  if (status === 'succeeded') return 'passed';
  if (status === 'failed' || status === 'cancelled') return 'failed';
  if (status === 'running' || status === 'starting' || status === 'queued') return 'grading';
  return 'pending';
}

async function ensureSubmissionRecorded(
  jobId: string,
  run: Record<string, unknown>,
): Promise<void> {
  const meta = jobMeta.get(jobId);
  if (!meta || meta.mode !== 'submit') return;
  if (recordedSubmissions.has(jobId)) return;

  const status = String(run.status || '');
  if (status !== 'succeeded' && status !== 'failed' && status !== 'cancelled') return;

  recordedSubmissions.add(jobId);
  const now = Number(run.finishedAt) || Date.now();
  const passed = status === 'succeeded';
  const gradeStatus = passed ? 'passed' : 'failed';
  const fullLogs = `${meta.preamble}${String(run.logs || '')}`;
  const logTail = fullLogs.split('\n').filter(Boolean).slice(-80);
  const gradePayload = {
    passed,
    kind: 'code-lab',
    summary: passed ? 'PASS' : (run.error || `exit ${run.exitCode ?? '?'}`),
    language: meta.language,
    exitCode: run.exitCode ?? null,
    gradedAt: now,
  };

  await pool.query(
    `INSERT INTO submissions
       (id, session_id, challenge_id, user_id, mode, k8s_name, status,
        entrypoint, input_path, output_path, report_path, results_path, app_prefix,
        manifest_key, platform_job, error, logs, grade_status, grade_result, graded_at,
        submitted_at, updated_at, finished_at)
     VALUES ($1,NULL,$2,$3,'submit',$4,$5,$6,NULL,NULL,NULL,NULL,NULL,NULL,NULL,$7,$8,$9,$10,$11,$12,$11,$11)
     ON CONFLICT (id) DO NOTHING`,
    [
      jobId,
      meta.challengeId,
      meta.userId,
      `code-lab-${jobId.slice(0, 8)}`,
      status === 'succeeded' ? 'succeeded' : status === 'cancelled' ? 'cancelled' : 'failed',
      'code-lab',
      run.error ? String(run.error) : null,
      JSON.stringify(logTail),
      gradeStatus,
      JSON.stringify(gradePayload),
      now,
      Number(run.createdAt) || now,
    ],
  );
}

async function getJob(userId: string, jobId: string): Promise<Record<string, unknown>> {
  const run = projectsRun.getRun(userId, jobId) as {
    status?: string;
    logs?: string;
    exitCode?: number | null;
    [k: string]: unknown;
  };
  const meta = jobMeta.get(jobId);
  try {
    await ensureSubmissionRecorded(jobId, run);
  } catch (err) {
    console.warn(
      `[code-lab] submission record failed for ${jobId}:`,
      (err as Error).message || err,
    );
  }
  const mode = meta?.mode || 'submit';
  const gradeStatus = gradeStatusFor(run.status);
  return {
    ...run,
    mode,
    challengeId: meta?.challengeId,
    logs: meta ? `${meta.preamble}${run.logs || ''}` : run.logs,
    gradeStatus,
  };
}

async function cancelJob(userId: string, jobId: string): Promise<Record<string, unknown>> {
  return projectsRun.cancelRun(userId, jobId);
}

type CodeLabSubmissionRecord = {
  id: string;
  sessionId: string;
  challengeId: string | null;
  name: string;
  status: string;
  gradeStatus: string | null;
  passed: boolean;
  message: string;
  stdout: string;
  stderr: string;
  submittedAt: number | null;
  gradedAt: number | null;
};

function publicCodeLabSubmission(row: Record<string, unknown>): CodeLabSubmissionRecord {
  let grade: Record<string, unknown> | null = null;
  const raw = row.grade_result;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    grade = raw as Record<string, unknown>;
  } else if (typeof raw === 'string') {
    try {
      grade = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      grade = null;
    }
  }
  const passed = row.grade_status === 'passed' || grade?.passed === true;
  const message =
    (typeof grade?.summary === 'string' && grade.summary)
    || (typeof grade?.message === 'string' && grade.message)
    || (passed ? 'PASS' : 'FAIL');
  let stdout = '';
  const logsRaw = row.logs;
  if (Array.isArray(logsRaw)) {
    stdout = logsRaw.map(String).join('\n');
  } else if (typeof logsRaw === 'string') {
    try {
      const parsed = JSON.parse(logsRaw);
      stdout = Array.isArray(parsed) ? parsed.map(String).join('\n') : logsRaw;
    } catch {
      stdout = logsRaw;
    }
  }
  return {
    id: String(row.id),
    sessionId: row.session_id != null ? String(row.session_id) : '',
    challengeId: row.challenge_id != null ? String(row.challenge_id) : null,
    name: String(row.k8s_name || row.id),
    status: String(row.status || 'succeeded'),
    gradeStatus: row.grade_status != null ? String(row.grade_status) : null,
    passed,
    message,
    stdout,
    stderr: row.error != null ? String(row.error) : '',
    submittedAt: row.submitted_at != null ? Number(row.submitted_at) : null,
    gradedAt: row.graded_at != null ? Number(row.graded_at) : null,
  };
}

/** Past code-lab submits for this user on this lab (across reloads). */
async function listSubmissionsForChallenge(
  challengeId: string,
  userId: string | null | undefined,
): Promise<CodeLabSubmissionRecord[]> {
  if (!challengeId || !userId) return [];
  const owner = sanitizeOwner(userId);
  const { rows } = await pool.query(
    `SELECT * FROM submissions
       WHERE challenge_id = $1
         AND mode = 'submit'
         AND entrypoint = 'code-lab'
         AND (user_id = $2 OR user_id = $3)
       ORDER BY submitted_at DESC
       LIMIT 50`,
    [challengeId, owner, userId],
  );
  return (rows as Record<string, unknown>[]).map(publicCodeLabSubmission);
}

module.exports = {
  loadStarter,
  startJob,
  getJob,
  cancelJob,
  resolveLanguage,
  listSubmissionsForChallenge,
};
