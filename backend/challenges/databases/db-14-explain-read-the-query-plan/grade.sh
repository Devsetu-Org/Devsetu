#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
use_showspot_db

if need_sql query.sql; then
  sql_mentions query.sql 'join' "a JOIN" || true
  # single statement
  n="$(sql_stmt_count query.sql)"
  [[ "$n" -le 1 ]] && ok "single statement" || fail "expected one statement, found $n"
  grade_rows query.sql ordered "my bookings for cust_ria" <<'SQL' || true
SELECT b.id AS booking_id, b.status, s.row_label, s.seat_number
FROM bookings b
LEFT JOIN booking_seats bs ON bs.booking_id = b.id
LEFT JOIN seats s ON s.id = bs.seat_id
WHERE b.customer_id = 'cust_ria'
ORDER BY b.created_at, b.id, s.row_label, s.seat_number;
SQL
fi

pass "my bookings one query"
