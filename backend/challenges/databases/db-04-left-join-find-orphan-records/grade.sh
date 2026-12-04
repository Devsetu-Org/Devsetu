#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
use_showspot_db

if need_sql query.sql; then
  sql_mentions query.sql 'group[[:space:]]+by' "GROUP BY" || true
  grade_rows query.sql ordered "daily revenue per venue 24–30 Nov" <<'SQL' || true
SELECT
  v.name AS venue_name,
  date(b.created_at) AS day,
  COUNT(*) AS booking_count,
  SUM(b.total_cents) AS revenue_cents
FROM bookings b
JOIN shows s ON s.id = b.show_id
JOIN venues v ON v.id = s.venue_id
WHERE b.status = 'confirmed'
  AND b.created_at >= '2026-11-24 00:00:00'
  AND b.created_at <  '2026-12-01 00:00:00'
GROUP BY v.name, date(b.created_at)
ORDER BY day, venue_name;
SQL
fi

pass "daily revenue report matches"
