#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
use_showspot_db

if need_sql query.sql; then
  sql_mentions query.sql 'group[[:space:]]+by' "GROUP BY" || true
  sql_mentions query.sql 'having' "HAVING" || true
  grade_rows query.sql ordered "scheduled shows under 20% occupancy" <<'SQL' || true
SELECT
  sh.id AS show_id,
  m.title AS movie_title,
  sh.starts_at,
  COUNT(DISTINCT bs.seat_id) AS seats_sold,
  COUNT(DISTINCT seats.id) AS seat_capacity,
  CAST(COUNT(DISTINCT bs.seat_id) AS REAL) / COUNT(DISTINCT seats.id) AS occupancy
FROM shows sh
JOIN movies m ON m.id = sh.movie_id
JOIN seats ON seats.venue_id = sh.venue_id
LEFT JOIN bookings b ON b.show_id = sh.id AND b.status = 'confirmed'
LEFT JOIN booking_seats bs ON bs.booking_id = b.id
WHERE sh.status = 'scheduled'
GROUP BY sh.id, m.title, sh.starts_at
HAVING CAST(COUNT(DISTINCT bs.seat_id) AS REAL) / COUNT(DISTINCT seats.id) < 0.20
ORDER BY occupancy, sh.id;
SQL
fi

pass "occupancy report"
