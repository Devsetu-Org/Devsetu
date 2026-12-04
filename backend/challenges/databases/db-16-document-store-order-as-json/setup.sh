#!/usr/bin/env bash
# Off-shelf lab — ShowSpot seed only (legacy orders-schema path removed).
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_sqlite
use_showspot_db
fresh_db_lab
seed_showspot

box_script <<EOF
install -o learner -g learner -m 664 /dev/null $ANSWERS/query.sql 2>/dev/null || true
install -d -o learner -g learner -m 755 $ANSWERS $TICKET
EOF

ok "ShowSpot seeded (off-shelf stub — rewrite before reopening)"
