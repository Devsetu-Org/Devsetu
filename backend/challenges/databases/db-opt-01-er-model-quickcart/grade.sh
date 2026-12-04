#!/usr/bin/env bash
# Optional ER modelling — Investigation only (entities, choices, relationship notes).
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
use_showspot_db

answers=/home/learner/answers

answer() {
  local key=$1
  in_box "test -f $answers/$key && cat $answers/$key" 2>/dev/null | sed -e 's/[[:space:]]*$//' || true
}

trim() {
  sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//' <<<"$1"
}

norm() {
  trim "$1" | tr '[:upper:]' '[:lower:]'
}

got_entities="$(norm "$(answer entitiesList)")"
got_addr="$(norm "$(answer addressModel)")"
got_price="$(norm "$(answer priceHistory)")"
got_cart="$(norm "$(answer cartManyProducts)")"
got_notes="$(norm "$(answer modelNotes)")"

[[ -n "$got_entities" && -n "$got_addr" && -n "$got_price" && -n "$got_cart" && -n "$got_notes" ]] \
  || fail "Fill every Investigation field, then Submit"

need_ent() {
  local needle=$1 label=$2
  if [[ "$got_entities" != *"$needle"* ]]; then
    fail "Investigation entities should mention $label (got: $got_entities)"
    return 1
  fi
  return 0
}

need_ent customer "customers" || true
need_ent address "addresses (or delivery_address)" || true
need_ent product "products" || true
need_ent categor "categories" || true
need_ent cart "carts" || true
need_ent order "orders" || true
need_ent payment "payments" || true
need_ent refund "refunds" || true
need_ent warehouse "warehouses" || true
if [[ "$got_entities" != *invent* && "$got_entities" != *stock* ]]; then
  fail "Investigation entities should mention inventory (or stock) (got: $got_entities)"
fi
bail_if_failed
ok "core entities listed"

[[ "$got_addr" == "addresses_fk" ]] \
  || fail "Addresses: prefer a separate addresses table with customer_id FK (not one column on customers)"
ok "address modelling"

[[ "$got_price" == "line_price" ]] \
  || fail "Price history: store the charged price on the order line (do not rely only on today's product price)"
ok "historical price"

[[ "$got_cart" == "cart_items" ]] \
  || fail "Carts: use a cart_items (or similar) table for the many-to-many with products"
ok "cart line items"

echo "$got_notes" | grep -Eq 'foreign|fk|relationship|1:|n:|many' \
  || fail "Relationship notes should mention relationships / FKs / 1:N / many-to-many (even briefly)"
ok "relationship notes"

pass "QuickCart ER investigation"
