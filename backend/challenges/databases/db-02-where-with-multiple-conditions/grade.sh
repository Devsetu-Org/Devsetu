#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
use_showspot_db

if need_sql query.sql; then
  sql_mentions query.sql 'join' "a JOIN — customer name and seat labels are not columns on bookings" || true
  sql_mentions query.sql 'confirmed' "status = confirmed" || true
  grade_rows query.sql ordered "guest checklist for show_galaxy_fri_1930" <<'SQL' || true
SELECT
  c.name AS customer_name,
  se.row_label,
  se.seat_number,
  b.id AS booking_id
FROM bookings b
JOIN customers c ON c.id = b.customer_id
JOIN booking_seats bs ON bs.booking_id = b.id
JOIN seats se ON se.id = bs.seat_id
WHERE b.show_id = 'show_galaxy_fri_1930'
  AND b.status = 'confirmed'
ORDER BY se.row_label, se.seat_number, b.id;
SQL
fi

pass "guest checklist matches"
