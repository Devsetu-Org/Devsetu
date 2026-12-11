'use strict';

const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const pool = require('../db/pool');
const k8s = require('./k8sCluster');
const loader = require('../challenges/loader');
const linuxBox = require('./linuxBox');
const kafkaBox = require('./kafkaBox');
const sparkBox = require('./sparkBox');
const { isBoxLabType, isKafkaLabType, isSparkLabType, labPackDir } = require('../challenges/labTypes');
const { sanitizeOwner } = require('./workspaceStore');

/** Labs whose only deliverable is the Investigation form — no machine. */
const FORM_ONLY_CHALLENGES = new Set(['db-opt-01-er-model-quickcart']);

export type K8sGradeResult = {
  passed: boolean;
  message: string;
  stdout: string;
  stderr: string;
};

export type K8sSubmissionRecord = {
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

async function gradeK8sSession(
  ns: string,
  challengeId: string,
  investigation?: Record<string, string> | null,
): Promise<K8sGradeResult> {
  const c = loader.getChallenge(challengeId) as {
    sandboxType?: string | null;
    k8sPlatform?: { grade?: { script?: string; timeoutSeconds?: number } };
  } | null;
  const script = c?.k8sPlatform?.grade?.script || 'grade.sh';
  const timeoutMs = Math.max(
    10_000,
    (c?.k8sPlatform?.grade?.timeoutSeconds || 60) * 1000,
  );

  if (investigation && typeof investigation === 'object') {
    if (isSparkLabType(c?.sandboxType)) {
      await sparkBox.writeInvestigationAnswers(ns, investigation);
    } else if (isKafkaLabType(c?.sandboxType)) {
      await kafkaBox.writeInvestigationAnswers(ns, investigation);
    } else if (isBoxLabType(c?.sandboxType)) {
      await linuxBox.writeInvestigationAnswers(ns, investigation);
    }
  }

  const env = isBoxLabType(c?.sandboxType)
    ? linuxBox.scriptEnv()
    : isKafkaLabType(c?.sandboxType)
      ? kafkaBox.scriptEnv(ns)
      : isSparkLabType(c?.sandboxType)
        ? sparkBox.scriptEnv(ns)
        : undefined;
  const result = await k8s.runChallengeScript(ns, challengeId, script, { timeoutMs, env });
  return summarizeGrade(result.code ?? 1, result.stdout || '', result.stderr || '');
}

function summarizeGrade(code: number, stdoutRaw: string, stderrRaw: string): K8sGradeResult {
  const stdout = (stdoutRaw || '').trim();
  const stderr = (stderrRaw || '').trim();
  const passed = code === 0;
  const firstLine = (text: string, tag: string): string => {
    const match = text.split('\n').map((line) => line.trim()).find((line) => new RegExp(`^${tag}:`, 'i').test(line));
    return match || '';
  };
  const message = passed
    ? firstLine(stdout, 'PASS') || stdout.split('\n').filter(Boolean).pop() || 'PASS'
    : firstLine(stderr, 'FAIL')
      || firstLine(stdout, 'fail')
      || stderr.split('\n').filter(Boolean).pop()
      || stdout.split('\n').filter(Boolean).pop()
      || `grade exited ${code}`;
  return { passed, message, stdout, stderr };
}

function formOnlyError(status: number, message: string): Error & { status: number } {
  return Object.assign(new Error(message), { status });
}

/**
 * Grade an Investigation-only lab from the submitted form. No cluster and no machine.
 */
async function gradeFormInvestigation(
  challengeId: string,
  userId: string,
  investigation: Record<string, unknown>,
): Promise<K8sGradeResult & { submission: K8sSubmissionRecord }> {
  if (!FORM_ONLY_CHALLENGES.has(challengeId)) {
    throw formOnlyError(400, 'This lab is graded on its machine.');
  }
  const scriptPath = path.join(labPackDir(challengeId), 'grade.sh');
  if (!fs.existsSync(scriptPath)) {
    throw formOnlyError(500, 'grade script missing');
  }

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'inv-'));
  try {
    for (const [key, value] of Object.entries(investigation)) {
      if (!/^[A-Za-z][A-Za-z0-9_]{0,40}$/.test(key)) continue;
      const text = String(value ?? '').replace(/\0/g, '').slice(0, 8000);
      fs.writeFileSync(path.join(dir, key), text, { mode: 0o600 });
    }
    const result = await runLocalGrade(scriptPath, dir, challengeId);
    const grade = summarizeGrade(result.code, result.stdout, result.stderr);
    const submission = await recordFormSubmission(challengeId, userId, grade);
    return { ...grade, submission };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function runLocalGrade(
  scriptPath: string,
  answersDir: string,
  challengeId: string,
): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn('bash', [scriptPath], {
      cwd: path.dirname(scriptPath),
      env: {
        ...process.env,
        ANSWERS_DIR: answersDir,
        CHALLENGE_ID: challengeId,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(formOnlyError(504, 'grade timed out'));
    }, 20_000);
    child.stdout.on('data', (d: Buffer) => { stdout += d.toString(); });
    child.stderr.on('data', (d: Buffer) => { stderr += d.toString(); });
    child.on('error', (err: Error) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code: number | null) => {
      clearTimeout(timer);
      resolve({ code: code ?? 1, stdout, stderr });
    });
  });
}

async function recordFormSubmission(
  challengeId: string,
  userId: string,
  grade: K8sGradeResult,
): Promise<K8sSubmissionRecord> {
  const jobId = uuidv4();
  const now = Date.now();
  const owner = sanitizeOwner(userId);
  const gradePayload = {
    passed: grade.passed,
    kind: 'investigation',
    summary: grade.message,
    stdout: grade.stdout,
    stderr: grade.stderr,
    gradedAt: now,
  };
  const name = `inv-${jobId.slice(0, 8)}`;
  await pool.query(
    `INSERT INTO submissions
       (id, session_id, challenge_id, user_id, mode, k8s_name, status,
        entrypoint, input_path, output_path, report_path, results_path, app_prefix,
        manifest_key, platform_job, error, logs, grade_status, grade_result, graded_at,
        submitted_at, updated_at, finished_at)
     VALUES ($1,NULL,$2,$3,'submit',$4,'succeeded',$5,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,$6,$7,$8,$9,$9,$9,$9)`,
    [
      jobId,
      challengeId,
      owner,
      name,
      'investigation',
      JSON.stringify([grade.message]),
      grade.passed ? 'passed' : 'failed',
      JSON.stringify(gradePayload),
      now,
    ],
  );
  return {
    id: jobId,
    sessionId: '',
    challengeId,
    name,
    status: 'succeeded',
    gradeStatus: grade.passed ? 'passed' : 'failed',
    passed: grade.passed,
    message: grade.message,
    stdout: grade.stdout,
    stderr: grade.stderr,
    submittedAt: now,
    gradedAt: now,
  };
}

async function recordK8sSubmission(
  session: { id: string; challengeId?: string | null; userId?: string | null },
  grade: K8sGradeResult,
): Promise<K8sSubmissionRecord> {
  const jobId = uuidv4();
  const now = Date.now();
  const gradePayload = {
    passed: grade.passed,
    kind: 'k8s',
    summary: grade.message,
    stdout: grade.stdout,
    stderr: grade.stderr,
    gradedAt: now,
  };
  const name = `k8s-${jobId.slice(0, 8)}`;
  await pool.query(
    `INSERT INTO submissions
       (id, session_id, challenge_id, user_id, mode, k8s_name, status,
        entrypoint, input_path, output_path, report_path, results_path, app_prefix,
        manifest_key, platform_job, error, logs, grade_status, grade_result, graded_at,
        submitted_at, updated_at, finished_at)
     VALUES ($1,$2,$3,$4,'submit',$5,'succeeded',$6,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,$7,$8,$9,$10,$10,$10,$10)`,
    [
      jobId,
      session.id,
      session.challengeId || null,
      session.userId || null,
      name,
      'kubernetes',
      JSON.stringify([grade.message]),
      grade.passed ? 'passed' : 'failed',
      JSON.stringify(gradePayload),
      now,
    ],
  );
  return {
    id: jobId,
    sessionId: session.id,
    challengeId: session.challengeId || null,
    name,
    status: 'succeeded',
    gradeStatus: grade.passed ? 'passed' : 'failed',
    passed: grade.passed,
    message: grade.message,
    stdout: grade.stdout,
    stderr: grade.stderr,
    submittedAt: now,
    gradedAt: now,
  };
}

function publicK8sSubmission(row: Record<string, unknown>): K8sSubmissionRecord {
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
  return {
    id: String(row.id),
    sessionId: row.session_id != null ? String(row.session_id) : '',
    challengeId: row.challenge_id != null ? String(row.challenge_id) : null,
    name: String(row.k8s_name || row.id),
    status: String(row.status || 'succeeded'),
    gradeStatus: row.grade_status != null ? String(row.grade_status) : null,
    passed,
    message,
    stdout: typeof grade?.stdout === 'string' ? grade.stdout : '',
    stderr: typeof grade?.stderr === 'string' ? grade.stderr : '',
    submittedAt: row.submitted_at != null ? Number(row.submitted_at) : null,
    gradedAt: row.graded_at != null ? Number(row.graded_at) : null,
  };
}

async function listK8sSubmissionsForSession(sessionId: string): Promise<K8sSubmissionRecord[]> {
  const { rows } = await pool.query(
    `SELECT * FROM submissions
       WHERE session_id = $1 AND mode = 'submit' AND entrypoint = 'kubernetes'
       ORDER BY submitted_at DESC LIMIT 50`,
    [sessionId],
  );
  return (rows as Record<string, unknown>[]).map(publicK8sSubmission);
}

/** All Kubernetes/Spark-box submits for this user on this lab (across sittings). */
async function listK8sSubmissionsForChallenge(
  challengeId: string,
  userId: string | null | undefined,
): Promise<K8sSubmissionRecord[]> {
  if (!challengeId || !userId) return [];
  // Sessions + submissions store sanitizeOwner(userId); JWT sub may still have
  // chars like `|` from OAuth. Match both so the Submissions tab is not empty.
  const { sanitizeOwner } = require('./workspaceStore');
  const owner = sanitizeOwner(userId);
  const { rows } = await pool.query(
    `SELECT * FROM submissions
       WHERE challenge_id = $1
         AND mode = 'submit'
         AND entrypoint IN ('kubernetes', 'investigation')
         AND (
           user_id = $2
           OR user_id = $3
           OR session_id IN (
             SELECT id FROM sessions WHERE user_id = $2 OR user_id = $3
           )
         )
       ORDER BY submitted_at DESC
       LIMIT 50`,
    [challengeId, owner, userId],
  );
  return (rows as Record<string, unknown>[]).map(publicK8sSubmission);
}

module.exports = {
  gradeK8sSession,
  gradeFormInvestigation,
  recordK8sSubmission,
  listK8sSubmissionsForSession,
  listK8sSubmissionsForChallenge,
};
