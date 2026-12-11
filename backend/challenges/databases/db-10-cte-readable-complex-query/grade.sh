#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
use_showspot_db

need_sql writes.sql || true
bail_if_failed

# Re-apply learner script (idempotent enough for these UPDATEs)
run_script_strict writes.sql || fail "writes.sql failed: $(script_err)"
bail_if_failed

price="$(sql_scalar <<'SQL'
SELECT base_price_cents FROM shows WHERE id='show_galaxy_fri_1930';
SQL
)"
[[ "$price" == "52000" ]] && ok "show price fixed" || fail "base_price_cents expected 52000, got $price"

other="$(sql_scalar <<'SQL'
SELECT base_price_cents FROM shows WHERE id='show_galaxy_sat_1430';
SQL
)"
[[ "$other" == "30000" ]] && ok "other show prices untouched" || fail "sat_1430 price changed: $other"

st="$(sql_scalar <<'SQL'
SELECT status FROM shows WHERE id='show_galaxy_wed_1100';
SQL
)"
[[ "$st" == "cancelled" ]] && ok "show cancelled" || fail "show status=$st"

open_b="$(sql_scalar <<'SQL'
SELECT count(*) FROM bookings
WHERE show_id='show_galaxy_wed_1100' AND status='confirmed';
SQL
)"
[[ "$open_b" == "0" ]] && ok "show bookings cancelled" || fail "confirmed bookings remain: $open_b"

pass "price fix + cancel"
