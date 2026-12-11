#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
use_showspot_db

if need_sql query.sql; then
  sql_mentions query.sql 'over[[:space:]]*\\(' "a window function (OVER)" || true
  grade_rows query.sql ordered "running Neon Express sales on 2026-11-28" <<'SQL' || true
SELECT
  b.created_at,
  b.id AS booking_id,
  COUNT(*) OVER (ORDER BY b.created_at, b.id) AS running_count
FROM bookings b
JOIN shows sh ON sh.id = b.show_id
WHERE b.status = 'confirmed'
  AND sh.movie_id = 'movie_neon'
  AND date(b.created_at) = '2026-11-28'
ORDER BY b.created_at, b.id;
SQL
fi

pass "opening-night running sales"
