#!/usr/bin/env bash
# ShowSpot: index customers.phone for support lookup.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_sqlite
use_showspot_db
fresh_db_lab
seed_showspot
seed_showspot_phone_bulk 2500
write_seed phone 9876543210

box_script <<EOF
install -o learner -g learner -m 664 /dev/null $ANSWERS/index.sql
EOF

write_ticket <<'TICKET'
# Ticket: Speed up phone lookup

Support filters `customers` by phone (`9876543210`). Add an index on `customers(phone)`.

Save DDL to `~/answers/index.sql` and apply it (`psql -f ~/answers/index.sql`).
TICKET

ok "ShowSpot seeded (db-11 phone index)"
