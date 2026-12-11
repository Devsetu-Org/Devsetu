#!/usr/bin/env bash
# ShowSpot: weekly founders report per venue (24–30 Nov 2026).
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_postgres
use_showspot_db
fresh_db_lab
seed_showspot
write_seed from-date 2026-11-24
write_seed to-date 2026-11-30

box_script <<EOF
install -o learner -g learner -m 664 /dev/null $ANSWERS/query.sql
EOF

write_ticket <<'TICKET'
# Ticket: Weekly founders report

Window: **2026-11-24** through **2026-11-30** (inclusive), by booking `created_at`.

One row per venue with:

| column | meaning |
| --- | --- |
| venue_name | venues.name |
| revenue_cents | SUM(total_cents) for confirmed bookings in window |
| refund_rate | refunded bookings / (confirmed + refunded) in window (0 if none) |

Use at least one CTE. Order by revenue_cents descending, then venue_name.

Save to `~/answers/query.sql`.
TICKET

ok "ShowSpot seeded (db-08 founders report)"
