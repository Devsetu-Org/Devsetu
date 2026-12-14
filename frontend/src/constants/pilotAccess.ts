/**
 * What the pilot role opens.
 *
 * The database row `pilot_access` (id `current`) is the source of truth.
 * These lists are the fallback until `loadPilotAccess()` returns, and they
 * match the row seeded on first migrate.
 */

import axios from 'axios';

export const PILOT_LAB_CATEGORIES = [
  'linux',
  'docker',
  'git',
  'http-apis',
  'databases',
] as const;

export const PILOT_MINOR_IDS = ['lsm-tree'] as const;

export interface PilotAccess {
  labCategories: string[];
  minorIds: string[];
  updatedAt: number;
}

let labSet = new Set<string>(PILOT_LAB_CATEGORIES);
let minorSet = new Set<string>(PILOT_MINOR_IDS);

export function applyPilotAccess(access: { labCategories: string[]; minorIds: string[] }): void {
  labSet = new Set(access.labCategories.map((id) => String(id || '').trim().toLowerCase()).filter(Boolean));
  minorSet = new Set(access.minorIds.map((id) => String(id || '').trim().toLowerCase()).filter(Boolean));
}

export async function loadPilotAccess(): Promise<PilotAccess> {
  const { data } = await axios.get('/api/pilot-access');
  const access = data as PilotAccess;
  applyPilotAccess({
    labCategories: Array.isArray(access.labCategories) ? access.labCategories : [],
    minorIds: Array.isArray(access.minorIds) ? access.minorIds : [],
  });
  return {
    labCategories: Array.isArray(access.labCategories) ? access.labCategories : [],
    minorIds: Array.isArray(access.minorIds) ? access.minorIds : [],
    updatedAt: Number(access.updatedAt) || 0,
  };
}

export function isPilotLabCategory(category: string | null | undefined): boolean {
  return labSet.has(String(category || ''));
}

export function isPilotMinor(minorId: string | null | undefined): boolean {
  return minorSet.has(String(minorId || ''));
}
