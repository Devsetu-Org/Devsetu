#!/usr/bin/env bash
# ShowSpot: refund booking book_refund_me all-or-nothing.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_sqlite
use_showspot_db
fresh_db_lab
seed_showspot
write_seed booking-id book_refund_me
write_seed payment-id pay_refund_target

box_script <<EOF
install -o learner -g learner -m 664 /dev/null $ANSWERS/refund.sql
EOF

write_ticket <<'TICKET'
# Ticket: Refund booking book_refund_me

All or nothing in one transaction:

1. INSERT a refunds row (any new id) for booking **book_refund_me** / payment **pay_refund_target**, amount 35000.
2. UPDATE that payment to `refunded`.
3. UPDATE the booking to `refunded`.
4. DELETE its booking_seats.

Save to `~/answers/refund.sql` and apply it.
TICKET

ok "ShowSpot seeded (db-10 refund)"
