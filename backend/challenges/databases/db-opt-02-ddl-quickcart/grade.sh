#!/usr/bin/env bash
# Optional DDL — Maple Library: at most five tables, three foreign keys.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
use_showspot_db

need_sql schema.sql || true
bail_if_failed

# Clean slate each grade
sql_learner <<'SQL'
DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;
GRANT ALL ON SCHEMA public TO learner;
SQL

run_script_strict schema.sql || fail "schema.sql failed: $(script_err)"
bail_if_failed
ok "schema.sql applied"

has_table() {
  local t=$1
  local n
  n="$(sql_scalar <<SQL
SELECT COUNT(*) FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name = '$t';
SQL
)"
  [[ "$n" == "1" ]]
}

require_one_of() {
  local label=$1; shift
  local t
  for t in "$@"; do
    if has_table "$t"; then
      ok "table $t ($label)"
      return 0
    fi
  done
  fail "Missing table for $label (tried: $*)"
  return 1
}

table_count="$(sql_scalar <<'SQL'
SELECT COUNT(*) FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE';
SQL
)"
[[ "$table_count" -ge 4 && "$table_count" -le 5 ]] \
  || fail "Maple Library needs 4 tables and at most 5 (got $table_count). members, authors, books, and loans are enough"
ok "table count $table_count"

require_one_of "members" members patrons borrowers || true
require_one_of "authors" authors writers || true
require_one_of "books" books titles || true
require_one_of "loans" loans checkouts borrows || true
bail_if_failed

fk_link() {
  local label=$1 from_tables=$2 from_cols=$3 to_tables=$4
  local n
  n="$(sql_scalar <<SQL
SELECT COUNT(*)
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kcu
  ON tc.constraint_name = kcu.constraint_name
 AND tc.table_schema = kcu.table_schema
JOIN information_schema.constraint_column_usage ccu
  ON ccu.constraint_name = tc.constraint_name
 AND ccu.table_schema = tc.table_schema
WHERE tc.constraint_type = 'FOREIGN KEY'
  AND tc.table_schema = 'public'
  AND kcu.table_name IN ($from_tables)
  AND kcu.column_name IN ($from_cols)
  AND ccu.table_name IN ($to_tables);
SQL
)"
  [[ "$n" -ge 1 ]] || fail "Missing foreign key: $label"
  ok "$label"
}

fk_link "books.author_id → authors" \
  "'books','titles'" "'author_id','writer_id'" "'authors','writers'" || true
fk_link "loans.member_id → members" \
  "'loans','checkouts','borrows'" "'member_id','borrower_id','patron_id'" "'members','patrons','borrowers'" || true
fk_link "loans.book_id → books" \
  "'loans','checkouts','borrows'" "'book_id','title_id'" "'books','titles'" || true
bail_if_failed

email_cols="$(sql_scalar <<'SQL'
SELECT COUNT(*) FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('members', 'patrons', 'borrowers')
  AND column_name = 'email';
SQL
)"
[[ "$email_cols" -ge 1 ]] \
  || fail "members should have an email column (email is not its own table)"
ok "email column on members"

due_cols="$(sql_scalar <<'SQL'
SELECT COUNT(*) FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('loans', 'checkouts', 'borrows')
  AND column_name IN ('due_on', 'due_date', 'due_at', 'return_by');
SQL
)"
[[ "$due_cols" -ge 1 ]] \
  || fail "loans should store a due date (due_on, due_date, due_at, or return_by)"
ok "loan stores a due date"

pk_count="$(sql_scalar <<'SQL'
SELECT COUNT(*) FROM information_schema.table_constraints
WHERE table_schema = 'public' AND constraint_type = 'PRIMARY KEY';
SQL
)"
[[ "$pk_count" -ge 4 ]] \
  || fail "Each table needs a primary key (got $pk_count)"
ok "primary keys present ($pk_count)"

pass "Maple Library DDL schema looks relational"
