'use strict';

/**
 * What the pilot role opens. The row `pilot_access.id = 'current'` is the
 * source of truth. The lists below are only the fallback until that row loads,
 * and the seed written on first migrate.
 */

const ROW_ID = 'current';
const CACHE_MS = 15_000;
const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const DEFAULT_LAB_CATEGORIES = ['linux', 'docker', 'git', 'http-apis', 'databases'];
const DEFAULT_MINOR_IDS = ['lsm-tree'];

type Cache = {
  labCategories: string[];
  minorIds: string[];
  labs: Set<string>;
  minors: Set<string>;
  updatedAt: number;
  loadedAt: number;
};

let cache: Cache = {
  labCategories: DEFAULT_LAB_CATEGORIES.slice(),
  minorIds: DEFAULT_MINOR_IDS.slice(),
  labs: new Set(DEFAULT_LAB_CATEGORIES),
  minors: new Set(DEFAULT_MINOR_IDS),
  updatedAt: 0,
  loadedAt: 0,
};

function asIdList(value: unknown, fallback: string[]): string[] {
  const raw = typeof value === 'string' ? safeParse(value) : value;
  if (!Array.isArray(raw)) return fallback.slice();
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const id = String(item || '').trim().toLowerCase();
    if (!id || seen.has(id) || !ID_RE.test(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

function safeParse(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function apply(labCategories: string[], minorIds: string[], updatedAt: number): PilotAccessView {
  cache = {
    labCategories,
    minorIds,
    labs: new Set(labCategories),
    minors: new Set(minorIds),
    updatedAt,
    loadedAt: Date.now(),
  };
  return publicView();
}

export type PilotAccessView = {
  labCategories: string[];
  minorIds: string[];
  updatedAt: number;
};

function publicView(): PilotAccessView {
  return {
    labCategories: cache.labCategories.slice(),
    minorIds: cache.minorIds.slice(),
    updatedAt: cache.updatedAt,
  };
}

/** Refresh from `pilot_access` when the in-memory copy is older than 15s. */
async function loadPilotAccess(force = false): Promise<PilotAccessView> {
  if (!force && cache.loadedAt && Date.now() - cache.loadedAt < CACHE_MS) {
    return publicView();
  }
  try {
    const pool = require('../db/pool');
    const { rows } = await pool.query(
      `SELECT lab_categories, minor_ids, updated_at FROM pilot_access WHERE id = $1`,
      [ROW_ID],
    );
    const row = rows[0] as
      | { lab_categories?: unknown; minor_ids?: unknown; updated_at?: unknown }
      | undefined;
    if (!row) return publicView();
    return apply(
      asIdList(row.lab_categories, DEFAULT_LAB_CATEGORIES),
      asIdList(row.minor_ids, DEFAULT_MINOR_IDS),
      Number(row.updated_at) || 0,
    );
  } catch (err) {
    console.warn('[pilot-access] read failed:', (err as Error).message);
    return publicView();
  }
}

function normalizeIds(value: unknown, label: string): string[] {
  if (!Array.isArray(value)) {
    const err = new Error(`${label} must be a list of ids`) as Error & { status?: number };
    err.status = 400;
    throw err;
  }
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    const id = String(item || '').trim().toLowerCase();
    if (!id || seen.has(id)) continue;
    if (!ID_RE.test(id) || id.length > 64) {
      const err = new Error(`${label} has an invalid id: ${id || '(empty)'}`) as Error & { status?: number };
      err.status = 400;
      throw err;
    }
    seen.add(id);
    out.push(id);
  }
  return out;
}

/** Replace the current row. An empty list means the pilot opens nothing of that kind. */
async function savePilotAccess(labCategories: unknown, minorIds: unknown): Promise<PilotAccessView> {
  const labs = normalizeIds(labCategories, 'labCategories');
  const minors = normalizeIds(minorIds, 'minorIds');
  const updatedAt = Date.now();
  const pool = require('../db/pool');
  await pool.query(
    `INSERT INTO pilot_access (id, lab_categories, minor_ids, updated_at)
     VALUES ($1, $2::jsonb, $3::jsonb, $4)
     ON CONFLICT (id) DO UPDATE SET
       lab_categories = EXCLUDED.lab_categories,
       minor_ids = EXCLUDED.minor_ids,
       updated_at = EXCLUDED.updated_at`,
    [ROW_ID, JSON.stringify(labs), JSON.stringify(minors), updatedAt],
  );
  return apply(labs, minors, updatedAt);
}

function isPilotLabCategory(category: unknown): boolean {
  return cache.labs.has(String(category || ''));
}

function isPilotMinor(minorId: unknown): boolean {
  return cache.minors.has(String(minorId || ''));
}

module.exports = {
  DEFAULT_LAB_CATEGORIES,
  DEFAULT_MINOR_IDS,
  loadPilotAccess,
  savePilotAccess,
  isPilotLabCategory,
  isPilotMinor,
};
