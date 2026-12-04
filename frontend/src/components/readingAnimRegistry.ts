import type React from 'react';

/** Shared mutable map so track anim modules can HMR-register without stale importer bindings. */
export type ReadingAnimComp = (props: { animate: boolean }) => React.ReactElement | null;

export const READING_ANIM_BY_ID: Record<string, ReadingAnimComp> = {};

/** Merge (and overwrite) animation components. Safe to call on every module load / HMR. */
export function registerReadingAnims(map: Record<string, ReadingAnimComp>): void {
  Object.assign(READING_ANIM_BY_ID, map);
}
