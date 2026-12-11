#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
use_showspot_db

if need_sql query.sql; then
  sql_mentions query.sql 'group[[:space:]]+by' "GROUP BY" || true
  grade_rows query.sql ordered "confirmed bookings per scheduled show" <<'SQL' || true
SELECT
  sh.id AS show_id,
  m.title AS movie_title,
  sh.starts_at,
  COUNT(b.id) AS booking_count
FROM shows sh
JOIN movies m ON m.id = sh.movie_id
LEFT JOIN bookings b ON b.show_id = sh.id AND b.status = 'confirmed'
WHERE sh.status = 'scheduled'
GROUP BY sh.id, m.title, sh.starts_at
ORDER BY booking_count, sh.id;
SQL
fi

pass "bookings-per-show report"
