#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
use_showspot_db

need_sql migration.sql || true
bail_if_failed
run_script_strict migration.sql || fail "migration.sql failed: $(script_err)"
bail_if_failed

col="$(sql_scalar <<'SQL'
SELECT count(*) FROM pragma_table_info('bookings') WHERE name='convenience_fee_cents';
SQL
)"
[[ "$col" == "1" ]] && ok "column present" || fail "convenience_fee_cents missing"

fee="$(sql_scalar <<'SQL'
SELECT convenience_fee_cents FROM bookings WHERE id='book_ria_ok';
SQL
)"
[[ "$fee" == "1500" ]] && ok "named booking fee set" || fail "book_ria_ok fee=$fee"

other="$(sql_scalar <<'SQL'
SELECT convenience_fee_cents FROM bookings WHERE id='book_ria_cancel_1';
SQL
)"
[[ "$other" == "0" ]] && ok "default fee on other rows" || fail "other fee=$other"

pass "convenience fee migration"
