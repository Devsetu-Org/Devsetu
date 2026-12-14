'use strict';

/** Platform roles — assigned by admin on approval or later. */

export type UserRole = 'admin' | 'pilot' | 'learner';

export const USER_ROLES: UserRole[] = ['admin', 'pilot', 'learner'];

const ROLE_SET = new Set<string>(USER_ROLES);

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && ROLE_SET.has(value);
}

export function parseUserRole(value: unknown, fallback: UserRole = 'learner'): UserRole {
  // The reviewer role is gone. Old rows and tokens fall back to learner.
  if (value === 'reviewer') return fallback;
  return isUserRole(value) ? value : fallback;
}

/** Track scoping belonged to the deleted reviewer role. Always store []. */
export function reviewTracksForRole(_role: UserRole, _tracks: unknown): string[] {
  return [];
}

export function roleImpliesAdmin(role: UserRole): boolean {
  return role === 'admin';
}

module.exports = {
  USER_ROLES,
  isUserRole,
  parseUserRole,
  reviewTracksForRole,
  roleImpliesAdmin,
};
