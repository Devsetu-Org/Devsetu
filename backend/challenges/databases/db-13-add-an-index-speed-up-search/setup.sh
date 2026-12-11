#!/usr/bin/env bash
# ShowSpot: diagnose + fix slow seat-map access path.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_sqlite
use_showspot_db
fresh_db_lab
seed_showspot
write_seed show-id show_galaxy_fri_1930

box_script <<EOF
install -o learner -g learner -m 664 /dev/null $ANSWERS/index.sql
install -o learner -g learner -m 664 /dev/null $ANSWERS/plan.txt
EOF

write_ticket <<'TICKET'
# Ticket: Seat map is slow

Show: **show_galaxy_fri_1930**

Seat-map style query joins bookings → booking_seats for that show. Run EXPLAIN, note the slow step in `~/answers/plan.txt`, then add an index (save DDL in `~/answers/index.sql`) that helps `booking_seats(booking_id)` (and/or related keys). Apply the index.
TICKET

ok "ShowSpot seeded (db-12 seat map plan)"
