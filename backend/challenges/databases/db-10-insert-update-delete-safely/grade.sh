#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
use_showspot_db

need_sql refund.sql || true
bail_if_failed
sql_mentions refund.sql 'begin' "BEGIN" || true
run_script_strict refund.sql || fail "refund.sql failed: $(script_err)"
bail_if_failed

bst="$(sql_scalar <<'SQL'
SELECT status FROM bookings WHERE id='book_refund_me';
SQL
)"
[[ "$bst" == "refunded" ]] && ok "booking refunded" || fail "booking status=$bst"

pst="$(sql_scalar <<'SQL'
SELECT status FROM payments WHERE id='pay_refund_target';
SQL
)"
[[ "$pst" == "refunded" ]] && ok "payment refunded" || fail "payment status=$pst"

seats="$(sql_scalar <<'SQL'
SELECT count(*) FROM booking_seats WHERE booking_id='book_refund_me';
SQL
)"
[[ "$seats" == "0" ]] && ok "seats freed" || fail "seats remain=$seats"

ref="$(sql_scalar <<'SQL'
SELECT count(*) FROM refunds WHERE booking_id='book_refund_me';
SQL
)"
[[ "$ref" -ge 1 ]] && ok "refund row present" || fail "no refund row"

pass "refund transaction"
