#!/usr/bin/env bash
# Optional: CREATE TABLE DDL for QuickCart on an empty Postgres database.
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
# Optional — CREATE TABLE for QuickCart

Turn your QuickCart ER model into Postgres DDL.

## Save to `~/answers/schema.sql`

Create tables (names can vary slightly, but graders look for these ideas):

- customers, addresses (FK → customers)
- categories, products (FK → categories)
- product_prices (FK → products; support changing prices over time)
- carts, cart_items (cart ↔ products)
- orders, order_items (store **unit_price_cents** on the line)
- payments (FK → orders), refunds (FK → payments)
- warehouses, inventory (product + warehouse, quantity)

Use `TEXT` / `INTEGER` primary keys, `REFERENCES` for FKs, and amounts in **integer cents**.

Apply with:

```bash
psql -f ~/answers/schema.sql
```

Submit re-runs your script on a clean schema and checks the catalog.
TICKET

ok "QuickCart DDL lab ready (db-opt-02)"
