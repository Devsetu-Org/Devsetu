/**
 * When locked, anyone can browse tracks/sections, but only admins can open labs
 * or other live content. Flip to false (and ACCESS_LOCKED=0 on the backend)
 * when the pilot opens to a wider audience.
 */
export const ACCESS_LOCKED = false;

/**
 * Until the pilot opens, every lab stays closed for anyone who is not an admin.
 * Admins can still open labs. Flip to false when the pilot starts.
 */
export const LABS_ADMIN_ONLY = true;

export const PILOT_BANNER = 'Pilot starting 15th Dec';

export const LABS_ADMIN_ONLY_MSG = 'Pilot starting 15th Dec. Labs are open for admins until then.';

export const WAITLIST_PATH = '/waitlist';

/** Old campus URL — keep working via redirect. */
export const LEGACY_WAITLIST_PATH = '/nitw';

export const ACCESS_LOCKED_OPEN_MSG =
  'Labs open with the closed pilot (15 Dec – 31 Dec). Join the waitlist at /waitlist.';

/** Closed pilot window shown on the waitlist page. */
export const PILOT = {
  startsLabel: '15 Dec 2026',
  endsLabel: '31 Dec 2026',
  startsIso: '2026-12-15',
  endsIso: '2026-12-31',
} as const;
