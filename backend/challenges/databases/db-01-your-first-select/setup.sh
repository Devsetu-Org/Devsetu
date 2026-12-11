#!/usr/bin/env bash
# ShowSpot: cancelled bookings for one phone at Galaxy Mall over the weekend.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_postgres
use_showspot_db
fresh_db_lab
seed_showspot

# Empty answer file so the SQL tab / nano have a place to write.
box_script <<EOF
install -o learner -g learner -m 664 /dev/null $ANSWERS/query.sql
EOF

ok "ShowSpot seeded (db-01 cancelled bookings at Galaxy Mall)"
