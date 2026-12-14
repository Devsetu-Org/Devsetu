'use strict';

/** Emails invited to the pilot. The row is the invite; `users.role` is the account. */

const pool = require('../db/pool');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_BATCH = 500;

export type PilotMember = {
  email: string;
  addedAt: number;
  userId: string | null;
  name: string | null;
  status: string | null;
  role: string | null;
};

function parseEmailList(input: unknown): { valid: string[]; invalid: string[] } {
  const raw = Array.isArray(input) ? input.join(',') : String(input || '');
  const valid: string[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();
  for (const part of raw.split(/[\s,;]+/)) {
    const email = part.trim().toLowerCase();
    if (!email) continue;
    if (!EMAIL_RE.test(email) || email.length > 254) {
      invalid.push(part.trim());
      continue;
    }
    if (seen.has(email)) continue;
    seen.add(email);
    valid.push(email);
  }
  return { valid, invalid };
}

function mapMember(row: Record<string, unknown>): PilotMember {
  return {
    email: String(row.email),
    addedAt: Number(row.added_at) || 0,
    userId: row.user_id ? String(row.user_id) : null,
    name: (row.name as string | null) || null,
    status: row.status ? String(row.status) : null,
    role: row.role ? String(row.role) : null,
  };
}

async function listPilotMembers(): Promise<PilotMember[]> {
  const { rows } = await pool.query(
    `SELECT m.email, m.added_at,
            u.id AS user_id, u.name, u.status, u.role
       FROM pilot_members m
       LEFT JOIN users u ON lower(u.email) = m.email
      ORDER BY m.added_at DESC, m.email ASC`,
  );
  return rows.map((row: Record<string, unknown>) => mapMember(row));
}

async function isPilotEmail(email: unknown): Promise<boolean> {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized) return false;
  const { rows } = await pool.query(`SELECT 1 FROM pilot_members WHERE email = $1`, [normalized]);
  return rows.length > 0;
}

/**
 * If this account's email is on the invite list, make them an active pilot.
 * Admins and rejected accounts are left alone.
 */
async function applyPilotInvite<T extends { id: string; email: string; role?: string | null; status?: string | null; isAdmin?: boolean }>(
  user: T | null | undefined,
): Promise<T | null | undefined> {
  if (!user) return user;
  if (user.role === 'admin' || user.isAdmin) return user;
  if (user.status === 'rejected') return user;
  if (!(await isPilotEmail(user.email))) return user;
  const { setUserRole, setUserStatus } = require('../auth/companyStore');
  let next: T = user;
  if (next.role !== 'pilot') {
    next = (await setUserRole({ userId: next.id, role: 'pilot' })) || next;
  }
  if (next.status === 'pending') {
    next = (await setUserStatus(next.id, 'active')) || next;
  }
  return next;
}

async function addPilotMembers(input: unknown): Promise<{
  added: string[];
  already: string[];
  invalid: string[];
  promoted: string[];
  members: PilotMember[];
}> {
  const { valid, invalid } = parseEmailList(input);
  if (valid.length + invalid.length > MAX_BATCH) {
    const err = new Error(`Paste at most ${MAX_BATCH} emails at a time`) as Error & { status?: number };
    err.status = 400;
    throw err;
  }
  if (valid.length === 0 && invalid.length === 0) {
    const err = new Error('Enter at least one email') as Error & { status?: number };
    err.status = 400;
    throw err;
  }

  const already: string[] = [];
  const added: string[] = [];
  if (valid.length > 0) {
    const { rows: existing } = await pool.query(
      `SELECT email FROM pilot_members WHERE email = ANY($1::text[])`,
      [valid],
    );
    const have = new Set(existing.map((row: { email: string }) => row.email));
    for (const email of valid) {
      if (have.has(email)) already.push(email);
      else added.push(email);
    }
    if (added.length > 0) {
      await pool.query(
        `INSERT INTO pilot_members (email, added_at)
         SELECT unnest($1::text[]), $2
         ON CONFLICT (email) DO NOTHING`,
        [added, Date.now()],
      );
    }
  }

  let promoted: string[] = [];
  if (valid.length > 0) {
    const { rows } = await pool.query(
      `UPDATE users
          SET role = 'pilot',
              review_tracks = '[]'::jsonb,
              is_admin = false,
              status = CASE WHEN status = 'pending' THEN 'active' ELSE status END
        WHERE lower(email) = ANY($1::text[])
          AND is_admin = false
          AND role NOT IN ('admin', 'pilot')
          AND status <> 'rejected'
        RETURNING email`,
      [valid],
    );
    promoted = rows.map((row: { email: string }) => String(row.email));
  }

  return {
    added,
    already,
    invalid,
    promoted,
    members: await listPilotMembers(),
  };
}

async function removePilotMember(email: unknown): Promise<PilotMember[]> {
  const normalized = String(email || '').trim().toLowerCase();
  if (!EMAIL_RE.test(normalized)) {
    const err = new Error('Enter a valid email') as Error & { status?: number };
    err.status = 400;
    throw err;
  }
  await pool.query(`DELETE FROM pilot_members WHERE email = $1`, [normalized]);
  await pool.query(
    `UPDATE users
        SET role = 'learner',
            review_tracks = '[]'::jsonb,
            is_admin = false
      WHERE lower(email) = $1
        AND role = 'pilot'
        AND is_admin = false`,
    [normalized],
  );
  return listPilotMembers();
}

module.exports = {
  listPilotMembers,
  isPilotEmail,
  applyPilotInvite,
  addPilotMembers,
  removePilotMember,
};
