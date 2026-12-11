#!/usr/bin/env bash
# ShowSpot: load my bookings + seats in one query (kill N+1).
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_sqlite
use_showspot_db
fresh_db_lab
seed_showspot
write_seed customer-id cust_ria

box_script <<EOF
install -o learner -g learner -m 664 /dev/null $ANSWERS/query.sql
EOF

write_ticket <<'TICKET'
# Ticket: My bookings in one query

Customer: **cust_ria**

Return booking id, status, seat row_label, seat_number for that customer in **one** SQL statement (JOIN / LEFT JOIN). Include bookings with no seats. Order by booking created_at, booking id, row_label, seat_number.

Save to `~/answers/query.sql`.
TICKET

ok "ShowSpot seeded (db-13 my bookings)"
