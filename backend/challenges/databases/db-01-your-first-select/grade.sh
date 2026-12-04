#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
use_showspot_db

if need_sql query.sql; then
  sql_mentions query.sql 'select' "a SELECT statement" || true
  sql_mentions query.sql 'from[[:space:]]+bookings|join[[:space:]]+bookings' "the bookings table" || true
  sql_mentions query.sql 'join' "a JOIN — phone, movie title, and venue name are not columns on bookings" || true
  grade_rows query.sql ordered "cancelled Galaxy Mall bookings for 9876543210" <<'SQL' || true
SELECT
  b.id AS booking_id,
  m.title AS movie_title,
  s.starts_at,
  b.created_at
FROM bookings b
JOIN customers c ON c.id = b.customer_id
JOIN shows s ON s.id = b.show_id
JOIN movies m ON m.id = s.movie_id
JOIN venues v ON v.id = s.venue_id
WHERE c.phone = '9876543210'
  AND v.name = 'Galaxy Mall Cinema'
  AND b.status = 'cancelled'
  AND b.created_at >= '2026-11-28 00:00:00'
  AND b.created_at <  '2026-11-30 00:00:00'
ORDER BY b.created_at, b.id;
SQL
fi

pass "cancelled bookings query matches"
