#!/usr/bin/env bash
# ShowSpot: fix show base price + cancel a quiet show safely.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_postgres
use_showspot_db
fresh_db_lab
seed_showspot

sql_learner <<'SQL'
UPDATE shows SET base_price_cents = 99999
WHERE id = 'show_galaxy_fri_1930';
SQL

write_seed price-show show_galaxy_fri_1930
write_seed price-cents 52000
write_seed cancel-show show_galaxy_wed_1100

box_script <<EOF
install -o learner -g learner -m 664 /dev/null $ANSWERS/writes.sql
EOF

ok "ShowSpot seeded (db-09 price + cancel)"
