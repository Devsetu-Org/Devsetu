#!/usr/bin/env npx tsx
/**
 * Run + Submit known-good solutions for Spark DE Chapter 1 labs.
 * Logs grade status and Spark execution time for threshold setting.
 *
 *   cd backend && npx tsx scripts/validateSparkDeCh1.ts
 *   cd backend && npx tsx scripts/validateSparkDeCh1.ts --id l1-derive-revenue-column
 *   cd backend && npx tsx scripts/validateSparkDeCh1.ts --mode submit
 */
'use strict';

import fs from 'fs';
import path from 'path';

require('dotenv').config({ override: true });

const pool = require('../db/pool');
const sparkLifecycle = require('../workspace/sparkLifecycle');
const workspaceStore = require('../workspace/workspaceStore');
const sparkJobs = require('../workspace/sparkJobs');
const { getObjectStore } = require('../workspace/objectStore');

const CH1 = [
  'l1-filter-valid-sales-rows',
  'l1-derive-revenue-column',
  'l1-sample-qa-slice',
] as const;

/** Prefer a real learner id so workspace/prefix matches UI sessions. */
const OWNER =
  process.env.VALIDATE_OWNER
  || 'b0bc19d0-1191-4e67-a426-b0b45c5de54c';
const DATA_ROOT =
  process.env.DEVLABS_DATA_ROOT
  || path.resolve(__dirname, '../../../platforms/devlabs-data');

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function loadPack(id: string): Record<string, unknown> {
  const p = path.join(__dirname, '../challenges/packs', `${id}.json`);
  return JSON.parse(fs.readFileSync(p, 'utf8')) as Record<string, unknown>;
}

function loadSolutionMain(id: string): string {
  const local = path.join(DATA_ROOT, 'challenges', id, 'solution', 'src', 'main.py');
  if (fs.existsSync(local)) return fs.readFileSync(local, 'utf8');
  throw new Error(`missing solution src/main.py for ${id} at ${local}`);
}

async function putSolution(sessionId: string, workspacePrefix: string, body: string): Promise<void> {
  await workspaceStore.putFile(sessionId, workspacePrefix, 'src/main.py', body);
}

async function waitJob(jobId: string, label: string): Promise<Record<string, unknown>> {
  for (let i = 0; i < 180; i += 1) {
    await sleep(5000);
    const row = await sparkJobs.refreshJobFromPlatform(jobId);
    const status = String(row?.status || 'unknown');
    const grade = String(row?.gradeStatus || row?.grade_status || '');
    process.stdout.write(`  [${label} ${i * 5}s] status=${status} grade=${grade || 'n/a'}\r`);
    if (status === 'succeeded' || status === 'failed') {
      // Give grader a moment if still pending.
      for (let j = 0; j < 36; j += 1) {
        const g = String(row?.gradeStatus || row?.grade_status || '');
        if (g === 'passed' || g === 'failed' || g === '' || g === 'null') {
          if (g === 'passed' || g === 'failed') break;
          if (status === 'failed' && (g === 'pending' || g === 'grading')) {
            await sleep(5000);
            Object.assign(row, await sparkJobs.refreshJobFromPlatform(jobId) || {});
            continue;
          }
          if (status === 'succeeded' && (g === 'pending' || g === 'grading' || !g || g === 'null')) {
            await sleep(5000);
            Object.assign(row, await sparkJobs.refreshJobFromPlatform(jobId) || {});
            continue;
          }
          break;
        }
        await sleep(5000);
        Object.assign(row, await sparkJobs.refreshJobFromPlatform(jobId) || {});
      }
      const enriched = await sparkJobs.enrichJobDebug(jobId);
      const pub = sparkJobs.publicJob(await sparkJobs.getJobRow(jobId));
      console.log(
        `\n  [${label}] status=${pub.status} grade=${pub.gradeStatus}`
        + ` execMs=${pub.executionDurationMs ?? 'n/a'}`
        + ` wallMs=${pub.wallDurationMs ?? 'n/a'}`
        + (pub.error ? ` error=${pub.error}` : ''),
      );
      if (pub.gradeResult?.summary) console.log(`  summary=${pub.gradeResult.summary}`);
      if (enriched?.applicationId) console.log(`  app=${enriched.applicationId}`);
      return pub;
    }
  }
  throw new Error(`${label} timed out waiting for job ${jobId}`);
}

async function runLab(
  id: string,
  modes: Array<'run' | 'submit'>,
): Promise<Array<{ id: string; mode: string; status: string; gradeStatus: string | null; execMs: number | null; summary?: string }>> {
  const pack = loadPack(id);
  const platform = (pack.platformSpec || {}) as Record<string, unknown>;
  const solution = loadSolutionMain(id);

  const { session } = await sparkLifecycle.startSparkSession({
    challengeId: id,
    userId: OWNER,
    candidateName: OWNER,
  });
  const sessionId = String(session.id);
  const workspacePrefix = String(session.workspacePrefix || '');
  console.log(`\n=== ${id} session=${sessionId} ===`);
  await putSolution(sessionId, workspacePrefix, solution);

  const out: Array<{
    id: string;
    mode: string;
    status: string;
    gradeStatus: string | null;
    execMs: number | null;
    summary?: string;
  }> = [];

  for (const mode of modes) {
    const cases = mode === 'run'
      ? (platform.runCases as string[] | undefined) || []
      : (platform.submitCases as string[] | undefined) || [];
    const useTestcases = Boolean(platform.testcasesPrefix && cases.length);
    const job = await sparkJobs.startSparkJob({
      session: {
        id: sessionId,
        challengeId: id,
        userId: OWNER,
        workspacePrefix,
        entrypoint: 'src/main.py',
      },
      mode,
      businessDate: String(platform.businessDate || '2024-01-01'),
      entrypoint: 'src/main.py',
      testcasesPrefix: useTestcases ? String(platform.testcasesPrefix) : undefined,
      cases: useTestcases ? cases : undefined,
      evalSolutionPath: useTestcases
        ? String(platform.testcasesPrefix)
        : String(platform.evalSolutionPath || ''),
      gradeKeys: Array.isArray(platform.gradeKeys) ? platform.gradeKeys.map(String) : undefined,
      gradeScript: platform.gradeScript ? String(platform.gradeScript) : undefined,
      outputFormat: (platform.outputFormat as 'parquet' | 'csv' | 'json') || 'parquet',
      limits: platform.limits as Record<string, unknown> | undefined,
    });
    const jobId = String(job.id || '');
    console.log(`  started ${mode} job=${jobId}`);
    const pub = await waitJob(jobId, mode);
    out.push({
      id,
      mode,
      status: String(pub.status || ''),
      gradeStatus: pub.gradeStatus != null ? String(pub.gradeStatus) : null,
      execMs: pub.executionDurationMs != null ? Number(pub.executionDurationMs) : null,
      summary: pub.gradeResult?.summary ? String(pub.gradeResult.summary) : undefined,
    });
  }
  return out;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const only = (() => {
    const i = args.indexOf('--id');
    return i >= 0 ? args[i + 1] : null;
  })();
  const modeArg = (() => {
    const i = args.indexOf('--mode');
    return i >= 0 ? args[i + 1] : null;
  })();
  const modes: Array<'run' | 'submit'> =
    modeArg === 'run' || modeArg === 'submit'
      ? [modeArg]
      : ['run', 'submit'];

  // Touch object store early so misconfig fails fast.
  getObjectStore();

  const ids = only ? [only] : [...CH1];
  const rows: Array<{
    id: string;
    mode: string;
    status: string;
    gradeStatus: string | null;
    execMs: number | null;
    summary?: string;
  }> = [];

  for (const id of ids) {
    rows.push(...await runLab(id, modes));
  }

  console.log('\n── Summary ──');
  for (const r of rows) {
    const sec = r.execMs != null ? `${(r.execMs / 1000).toFixed(1)}s` : 'n/a';
    const thr = r.execMs != null ? `${(r.execMs / 1000 + 30).toFixed(0)}s (+30)` : '';
    console.log(
      `${r.id} ${r.mode}: status=${r.status} grade=${r.gradeStatus} exec=${sec}`
      + (thr ? ` proposedThreshold=${thr}` : '')
      + (r.summary ? ` | ${r.summary}` : ''),
    );
  }

  await pool.end().catch(() => {});
  process.exit(rows.some((r) => r.status === 'failed' || r.gradeStatus === 'failed') ? 2 : 0);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => {});
  process.exit(1);
});
