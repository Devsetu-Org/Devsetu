#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
use_showspot_db

need_sql index.sql || true
box_ok "test -s $ANSWERS/plan.txt" || fail "~/answers/plan.txt missing or empty"
bail_if_failed
run_script_strict index.sql || fail "index.sql failed: $(script_err)"
bail_if_failed

idx="$(sql_scalar <<'SQL'
SELECT count(*) FROM pg_indexes
WHERE tablename = 'booking_seats';
SQL
)"
[[ "$idx" -ge 1 ]] && ok "booking_seats index exists" || fail "no index on booking_seats"

pass "seat map index"
