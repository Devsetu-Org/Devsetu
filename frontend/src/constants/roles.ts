/** Platform roles — assigned by admin. Keep in sync with backend/auth/roles.ts. */

export type UserRole = 'admin' | 'pilot' | 'learner';

export const USER_ROLES: UserRole[] = ['admin', 'pilot', 'learner'];

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  pilot: 'Pilot',
  learner: 'Learner',
};

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (USER_ROLES as string[]).includes(value);
}

export function userRoleLabel(role: UserRole | string | null | undefined): string {
  if (role && isUserRole(role)) return USER_ROLE_LABELS[role];
  return USER_ROLE_LABELS.learner;
}

export type ChallengeVisibleTo = 'admin' | 'pilots' | 'users';

export interface VisibilityMark {
  key: ChallengeVisibleTo;
  letter: 'A' | 'T' | 'P';
  label: string;
}

/** Compact track-list notation: Admin / Pilot / Public. */
export function visibilityMark(
  visibleTo: string | null | undefined,
): VisibilityMark {
  const raw = String(visibleTo || 'admin').trim().toLowerCase();
  if (raw === 'users') {
    return { key: 'users', letter: 'P', label: 'Public — learners can open' };
  }
  if (raw === 'pilots' || raw === 'reviewers') {
    return { key: 'pilots', letter: 'T', label: 'Pilot — pilots and admins' };
  }
  return { key: 'admin', letter: 'A', label: 'Admin — admins only' };
}
