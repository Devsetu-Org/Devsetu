/**
 * When locked, anyone can browse tracks/sections, but only admins can open labs
 * or other live content. Flip to false (and ACCESS_LOCKED=0 on the backend)
 * when the pilot opens to a wider audience.
 */
export const ACCESS_LOCKED = false;

/**
 * Until the pilot opens, every lab stays closed for learners.
 * Admins and pilot accounts can still open labs. Flip to false when the pilot starts.
 */
export const LABS_ADMIN_ONLY = true;

export const PILOT_BANNER = 'Pilot Run : 15th - 31st Dec';

export const LABS_ADMIN_ONLY_MSG = 'Pilot starting 15th Dec. Labs are open for admins and pilot accounts until then.';

export const ACCESS_LOCKED_OPEN_MSG =
  'Labs open with the closed pilot (15 Dec – 31 Dec).';

/** Closed pilot window. */
export const PILOT = {
  startsLabel: '15 Dec 2026',
  endsLabel: '31 Dec 2026',
  startsIso: '2026-12-15',
  endsIso: '2026-12-31',
} as const;
