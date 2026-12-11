#!/usr/bin/env bash
# ShowSpot: daily confirmed revenue per venue.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_postgres
use_showspot_db
fresh_db_lab
seed_showspot

box_script <<EOF
install -o learner -g learner -m 664 /dev/null $ANSWERS/query.sql
EOF

ok "ShowSpot seeded (db-04 daily revenue per venue)"
