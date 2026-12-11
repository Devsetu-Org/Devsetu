#!/usr/bin/env bash
# Optional: CREATE TABLE DDL for Maple Library on an empty Postgres database.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_sqlite
use_showspot_db
fresh_db_lab

sql_learner <<'SQL'
DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;
GRANT ALL ON SCHEMA public TO learner;
SQL

box_script <<EOF
install -d -o learner -g learner -m 755 $ANSWERS $TICKET
install -o learner -g learner -m 664 /dev/null $ANSWERS/schema.sql
EOF

write_ticket <<'TICKET'
# Optional — CREATE TABLE for Maple Library

Turn the Maple Library notebook into Postgres DDL. Four tables. Three one-to-many links.

## Save to `~/answers/schema.sql`

- `members` — `id` primary key, `name`, `email`
- `authors` — `id` primary key, `name`
- `books` — `id` primary key, `title`, `author_id` references `authors`
- `loans` — `id` primary key, `member_id` references `members`, `book_id` references `books`, and a due date (`due_on`)

At most 5 tables. Email stays a column on `members`.

Use `TEXT` primary keys and `REFERENCES` for foreign keys.

Apply with:

```bash
psql -f ~/answers/schema.sql
```

Submit runs your script again on a clean schema and checks the catalog.
TICKET

ok "Maple Library DDL lab ready (db-opt-02)"
