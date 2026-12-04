#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
use_showspot_db

if need_sql query.sql; then
  sql_mentions query.sql 'left[[:space:]]+join|left[[:space:]]+outer[[:space:]]+join' "LEFT JOIN" || true
  grade_rows query.sql ordered "orphan captured payments" <<'SQL' || true
SELECT
  p.id AS payment_id,
  p.amount_cents,
  p.created_at
FROM payments p
LEFT JOIN bookings b ON b.id = p.booking_id
WHERE p.status = 'captured'
  AND b.id IS NULL
ORDER BY p.id;
SQL
fi

if need_sql query_b.sql; then
  sql_mentions query_b.sql 'left[[:space:]]+join|left[[:space:]]+outer[[:space:]]+join' "LEFT JOIN" || true
  grade_rows query_b.sql ordered "never-sold seats at Galaxy Mall" <<'SQL' || true
SELECT
  se.id AS seat_id,
  v.name AS venue_name,
  se.row_label,
  se.seat_number
FROM seats se
JOIN venues v ON v.id = se.venue_id
LEFT JOIN booking_seats bs ON bs.seat_id = se.id
WHERE v.name = 'Galaxy Mall Cinema'
  AND bs.seat_id IS NULL
ORDER BY se.id;
SQL
fi

pass "orphan payments and never-sold seats match"
