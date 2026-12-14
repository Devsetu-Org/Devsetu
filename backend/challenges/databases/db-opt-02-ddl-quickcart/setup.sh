#!/usr/bin/env bash
# Optional open-ended practice: build Maple Library schema on database maple.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_postgres
use_maple_db
fresh_db_lab

sql_learner <<'SQL'
DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;
GRANT ALL ON SCHEMA public TO learner;
SQL

box_script <<EOF
install -d -o learner -g learner -m 755 $ANSWERS $TICKET
EOF

write_ticket <<'TICKET'
# Optional — Build Maple Library's schema (practice)

Maple Library is the institute’s central library. Use the design from the previous Investigation lab and create a Postgres schema on database `maple`.

This lab is **open-ended practice** — there is no graded Submit.

## On the machine

1. Open a terminal and connect with `psql` (database `maple` is already selected).
2. Create the tables and keys that match your design.
3. Validate: list tables and describe them (`\dt`, `\d table_name`) until the schema looks right.

Email usually stays a column on the member. Loans usually carry a due date and point at a member and a book.
TICKET

ok "Maple Library schema practice ready (db-opt-02)"
