'use strict';

import type { ExpressRequest, ExpressResponse, ExpressNextFunction } from '../types/express';

const express = require('express');
const { loadPilotAccess } = require('../billing/pilotAccess');

const router = express.Router();

/** GET /api/pilot-access — the current pilot map. Public so the app can lock the shelf. */
router.get('/', async (_req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  try {
    res.json(await loadPilotAccess());
  } catch (e) {
    next(e);
  }
});

module.exports = router;
