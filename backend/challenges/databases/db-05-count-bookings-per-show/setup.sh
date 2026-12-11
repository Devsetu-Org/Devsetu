#!/usr/bin/env bash
# ShowSpot: count confirmed bookings per scheduled show.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_postgres
use_showspot_db
fresh_db_lab
seed_showspot

box_script <<EOF
install -o learner -g learner -m 664 /dev/null $ANSWERS/query.sql
EOF

ok "ShowSpot seeded (db-05 bookings per show)"
