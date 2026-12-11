#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_postgres
use_showspot_db
fresh_db_lab
seed_showspot

box_script <<EOF
install -o learner -g learner -m 664 /dev/null $ANSWERS/query.sql
EOF

ok "ShowSpot seeded (db-02 private screening guest list for show_galaxy_fri_1930)"
