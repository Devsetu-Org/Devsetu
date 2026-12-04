#!/usr/bin/env bash
# Optional: ER-model QuickCart from requirements (no ShowSpot schema redesign).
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
# Optional — Design the data behind QuickCart

QuickCart is a grocery-delivery startup with **no schema yet**. Before anyone writes app code, propose a relational model.

## Requirements

- Customers with **multiple delivery addresses**
- Products grouped into **categories**
- Product **prices that change over time**, while past orders keep the price that was charged
- **Shopping carts** with multiple products
- **Orders** with multiple line items
- **Payments** and **partial refunds**
- **Inventory** tracked **per warehouse**

## Your tasks

1. Fill the **Investigation** tab: entity list, modelling choices, and a short relationship note (entities, PKs, 1:1 / 1:N / N:M).
2. Do **not** write `CREATE TABLE` yet — that is the next optional lab.

This lab does **not** redesign ShowSpot. Lab 1 still gives you ShowSpot’s finished model to explore.
TICKET

ok "QuickCart ER modelling lab ready (db-opt-01)"
