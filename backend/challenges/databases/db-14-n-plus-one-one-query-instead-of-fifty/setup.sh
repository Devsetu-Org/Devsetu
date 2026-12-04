#!/usr/bin/env bash
# ShowSpot: add convenience_fee_cents to bookings.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_sqlite
use_showspot_db
fresh_db_lab
seed_showspot
write_seed fee-booking book_ria_ok
write_seed fee-cents 1500

box_script <<EOF
install -o learner -g learner -m 664 /dev/null $ANSWERS/migration.sql
EOF

write_ticket <<'TICKET'
# Ticket: Convenience fee column

1. Add `bookings.convenience_fee_cents INTEGER NOT NULL DEFAULT 0`.
2. Set fee **1500** on booking **book_ria_ok** only.

Save to `~/answers/migration.sql` and apply it.
TICKET

ok "ShowSpot seeded (db-14 convenience fee)"
