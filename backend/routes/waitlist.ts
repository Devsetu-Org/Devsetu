'use strict';

import type { ExpressRequest, ExpressResponse, ExpressNextFunction } from '../types/express';

const express = require('express');
const pool = require('../db/pool');
const { requireAdmin } = require('../auth/middleware');

const router = express.Router();

// POST /api/waitlist — the public form is closed.
router.post('/', (_req: ExpressRequest, res: ExpressResponse) => {
  res.status(410).json({ error: 'The waitlist is closed.' });
});

// GET /api/waitlist — admin only.
router.get('/', requireAdmin, async (_req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  try {
    const { rows } = await pool.query(
      `SELECT email, role, organization, source, created_at
         FROM waitlist_signups
        ORDER BY created_at DESC`,
    );
    res.json({
      signups: rows.map((r: Record<string, unknown>) => ({
        email: String(r.email),
        role: String(r.role),
        organization: (r.organization as string | null) || null,
        source: (r.source as string | null) || null,
        createdAt: Number(r.created_at) || 0,
      })),
    });
  } catch (e) {
    next(e);
  }
});

// DELETE /api/waitlist/:email — admin only (test or spam entries).
router.delete('/:email', requireAdmin, async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  try {
    const email = String(req.params.email || '').toLowerCase().trim();
    const { rowCount } = await pool.query('DELETE FROM waitlist_signups WHERE email = $1', [email]);
    if (!rowCount) {
      res.status(404).json({ error: 'Sign-up not found' });
      return;
    }
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
