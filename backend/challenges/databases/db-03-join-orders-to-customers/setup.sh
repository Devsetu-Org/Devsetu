#!/usr/bin/env bash
# ShowSpot: orphan captured payments + never-sold seats at Galaxy Mall.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_postgres
use_showspot_db
fresh_db_lab
seed_showspot

box_script <<EOF
install -o learner -g learner -m 664 /dev/null $ANSWERS/query.sql
install -o learner -g learner -m 664 /dev/null $ANSWERS/query_b.sql
EOF

ok "ShowSpot seeded (db-03 orphan payments + never-sold Galaxy Mall seats)"
