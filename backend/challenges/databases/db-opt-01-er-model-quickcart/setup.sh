#!/usr/bin/env bash
# Optional: ER-model Maple Library from a four-entity notebook (no ShowSpot redesign).
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_sqlite
use_showspot_db
fresh_db_lab

# Modelling lab — empty public schema; learners do not query ShowSpot here.
sql_learner <<'SQL'
DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;
GRANT ALL ON SCHEMA public TO learner;
SQL

box_script <<EOF
install -d -o learner -g learner -m 755 $ANSWERS $TICKET
EOF

write_ticket <<'TICKET'
# Optional — Design the data behind Maple Library

Maple Library is a one-room neighborhood library. The volunteer’s notebook is the only record. There is no schema yet.

An **entity** is a kind of thing you store as its own table. A **primary key** names a row. A **foreign key** points at another table’s primary key. **One-to-many** means one row matches many rows (one author, many books).

## Requirements

- Members each have one name and one email.
- Authors write books. One author can write many books. Each book has one author.
- Books on the shelf have a title and that one author.
- A loan is one member borrowing one book, with a due date. A member has many loans over time. A book is loaned many times over the years.

Keep the model small: at most 5 entities. These requirements need four.

## Your tasks

1. Fill the **Investigation** tab: entity list, modelling choices, and a short relationship note (primary keys and 1:N).

ShowSpot stays as it is. Lab 1 still gives you ShowSpot’s finished model to explore.
TICKET

ok "Maple Library ER modelling lab ready (db-opt-01)"
