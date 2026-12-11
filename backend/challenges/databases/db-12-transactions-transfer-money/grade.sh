#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
use_showspot_db

need_sql index.sql || true
bail_if_failed
run_script_strict index.sql || fail "index.sql failed: $(script_err)"
bail_if_failed

idx="$(sql_scalar <<'SQL'
SELECT count(*) FROM pg_indexes
WHERE tablename = 'customers' AND indexdef ILIKE '%phone%';
SQL
)"
[[ "$idx" -ge 1 ]] && ok "phone index exists" || fail "no index on customers(phone)"

pass "phone index"
