'use strict';

import type { Pool, PoolConfig } from 'pg';

const fs = require('fs');
const { Pool: PgPool } = require('pg');

/**
 * TLS for managed Postgres (RDS).
 *
 * Docker (local compose): PGSSLMODE=disable
 * RDS: PGSSLMODE=verify-full and a readable Amazon RDS CA PEM:
 *   PGSSLROOTCERT=/app/certs/rds-global-bundle.pem
 *
 * curl -o certs/rds-global-bundle.pem \
 *   https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem
 */
function sslOption(): PoolConfig['ssl'] {
  const mode = String(process.env.PGSSLMODE || process.env.PGSSL || '').toLowerCase();
  if (!mode || mode === 'disable' || mode === 'false' || mode === '0') return undefined;

  const caPath = String(
    process.env.PGSSLROOTCERT || process.env.RDS_CA_BUNDLE || '',
  ).trim();
  const wantVerify = mode === 'verify-full' || mode === 'verify-ca' || mode === 'require';

  if (!wantVerify && mode !== 'prefer' && mode !== 'true' && mode !== '1') {
    return { rejectUnauthorized: false };
  }

  if (!caPath || !fs.existsSync(caPath)) {
    throw new Error(
      `[pg] PGSSLMODE=${mode} needs a CA file at PGSSLROOTCERT (tried "${caPath || '(unset)'}"). ` +
        'Mount certs/rds-global-bundle.pem and set PGSSLROOTCERT=/app/certs/rds-global-bundle.pem',
    );
  }

  const ca = fs.readFileSync(caPath, 'utf8');
  if (!ca.includes('BEGIN CERTIFICATE')) {
    throw new Error(`[pg] CA file at ${caPath} does not look like a PEM bundle`);
  }

  // Explicit CA — do not use ssl:true (that verifies against system CAs only).
  return { rejectUnauthorized: true, ca };
}

const pool: Pool = new PgPool({
  host: process.env.PGHOST || 'localhost',
  port: parseInt(process.env.PGPORT || '5432', 10),
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || 'postgres',
  database: process.env.PGDATABASE || 'devlabs',
  ssl: sslOption(),
  max: 10,
  idleTimeoutMillis: 30000,
});

pool.on('error', (err: Error) => {
  console.error('[pg] idle client error', err);
});

module.exports = pool;
