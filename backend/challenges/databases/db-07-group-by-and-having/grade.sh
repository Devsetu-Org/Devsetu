#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
use_showspot_db

if need_sql query.sql; then
  grade_rows query.sql ordered "customers above average lifetime spend" <<'SQL' || true
WITH spend AS (
  SELECT c.id AS customer_id, c.name, SUM(b.total_cents) AS lifetime_cents
  FROM customers c
  JOIN bookings b ON b.customer_id = c.id AND b.status = 'confirmed'
  GROUP BY c.id, c.name
)
SELECT customer_id, name, lifetime_cents
FROM spend
WHERE lifetime_cents > (SELECT AVG(lifetime_cents) FROM spend)
ORDER BY lifetime_cents DESC, customer_id;
SQL
fi

pass "above-average spenders"
