'use strict';

/** Who may open a challenge in Play / start a session. */

export type ChallengeVisibleTo = 'admin' | 'pilots' | 'users';

const VISIBLE_TO = new Set<string>(['admin', 'pilots', 'users']);

export function parseVisibleTo(value: unknown, fallback: ChallengeVisibleTo = 'admin'): ChallengeVisibleTo {
  const raw = String(value || '').trim().toLowerCase();
  // Legacy audience from the deleted reviewer role.
  if (raw === 'reviewers') return 'pilots';
  if (VISIBLE_TO.has(raw)) return raw as ChallengeVisibleTo;
  return fallback;
}

function roleOf(user: {
  admin?: boolean;
  role?: string | null;
  email?: string | null;
} | null | undefined): 'admin' | 'pilot' | 'learner' {
  const { isAdminUser } = require('../auth/middleware');
  if (isAdminUser(user) || user?.role === 'admin') return 'admin';
  if (user?.role === 'pilot') return 'pilot';
  return 'learner';
}

/**
 * - admin: admins only, unless the lab's category is on the pilot map
 * - pilots: admins + pilots
 * - users: admins + pilots + learners
 *
 * `visibleTo` may be the audience string or a challenge `{ visibleTo, category }`.
 */
function canViewChallenge(
  user: { admin?: boolean; role?: string | null; email?: string | null } | null | undefined,
  visibleTo: unknown,
): boolean {
  const { isPilotLabCategory } = require('../billing/pilotAccess');
  const challenge = visibleTo && typeof visibleTo === 'object'
    ? visibleTo as { visibleTo?: unknown; category?: unknown }
    : null;
  const role = roleOf(user);
  const audience = parseVisibleTo(challenge ? challenge.visibleTo : visibleTo, 'admin');
  if (role === 'admin') return true;
  if (role === 'pilot' && isPilotLabCategory(challenge?.category)) return true;
  if (audience === 'admin') return false;
  if (audience === 'pilots') return role === 'pilot';
  return true; // users
}

function canAccessReviewTab(
  user: { admin?: boolean; role?: string | null; email?: string | null } | null | undefined,
): boolean {
  return roleOf(user) === 'admin';
}

function canManageVisibility(
  user: { admin?: boolean; role?: string | null; email?: string | null } | null | undefined,
): boolean {
  return roleOf(user) === 'admin';
}

module.exports = {
  parseVisibleTo,
  canViewChallenge,
  canAccessReviewTab,
  canManageVisibility,
};
