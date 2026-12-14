#!/usr/bin/env bash
# Optional: investigate Maple Library ledgers → ER design choices (form-only).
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
# Optional — Investigate Maple Library's paper ledgers

Maple Library is the institute’s central library. Librarians have run daily work from paper ledgers: members, shelf titles and authors, and loans with due dates. There is no database yet.

An **entity** is a kind of thing you store as its own table. A **primary key** names a row. A **foreign key** points at another table’s primary key. **One-to-many** means one row matches many rows (one author, many books).

## Ledger facts

- Members each have one name and one email.
- Authors write books. One author can write many books. Each book has one author.
- Books on the shelf have a title and that one author.
- A loan is one member borrowing one book, with a due date. A member has many loans over time. A book is loaned many times over the years.

Keep the model small: at most 5 entities. These facts need four.

## Your tasks

1. Fill the **Investigation** tab: entity list (comma-separated, case-insensitive), modelling choices, and the three relationship mappings.
TICKET

ok "Maple Library ER investigation ready (db-opt-01)"
