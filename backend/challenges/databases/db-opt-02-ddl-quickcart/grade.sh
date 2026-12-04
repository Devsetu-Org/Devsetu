#!/usr/bin/env bash
# Optional DDL — apply schema.sql on a clean public schema and probe catalogs.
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
WHERE table_schema = 'public' AND table_name = '$t';
SQL
)"
  [[ "$n" == "1" ]]
}

# Accept common naming variants via OR checks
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

require_one_of "customers" customers || true
require_one_of "addresses" addresses customer_addresses delivery_addresses || true
require_one_of "categories" categories product_categories || true
require_one_of "products" products || true
require_one_of "product prices" product_prices prices product_price_history || true
require_one_of "carts" carts shopping_carts || true
require_one_of "cart items" cart_items shopping_cart_items || true
require_one_of "orders" orders || true
require_one_of "order items" order_items order_lines || true
require_one_of "payments" payments || true
require_one_of "refunds" refunds || true
require_one_of "warehouses" warehouses || true
require_one_of "inventory" inventory warehouse_inventory stock || true
bail_if_failed

# order line should carry a price column (historical charge)
price_cols="$(sql_scalar <<'SQL'
SELECT COUNT(*) FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('order_items', 'order_lines')
  AND column_name IN ('unit_price_cents', 'price_cents', 'charged_cents', 'total_cents');
SQL
)"
[[ "$price_cols" -ge 1 ]] \
  || fail "order_items / order_lines should store a charged price column (e.g. unit_price_cents)"
ok "order line stores price"

fk_count="$(sql_scalar <<'SQL'
SELECT COUNT(*) FROM information_schema.table_constraints
WHERE table_schema = 'public' AND constraint_type = 'FOREIGN KEY';
SQL
)"
[[ "$fk_count" -ge 6 ]] \
  || fail "Expected several FOREIGN KEY constraints (got $fk_count)"
ok "foreign keys present ($fk_count)"

pass "QuickCart DDL schema looks relational"
