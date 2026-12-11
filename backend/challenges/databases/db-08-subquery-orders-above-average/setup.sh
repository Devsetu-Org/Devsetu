#!/usr/bin/env bash
# ShowSpot: opening-night running sales for Neon Express on 2026-11-28.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_postgres
use_showspot_db
fresh_db_lab
seed_showspot
write_seed movie-id movie_neon
write_seed night 2026-11-28

box_script <<EOF
install -o learner -g learner -m 664 /dev/null $ANSWERS/query.sql
EOF

write_ticket <<'TICKET'
# Ticket: Opening-night sales

Movie: **Neon Express** (`movie_neon`)
Night: **2026-11-28** (created_at on that calendar day)

## Task

1. Running confirmed sales for that movie that night:
   columns `created_at`, `booking_id`, `running_count`
   ordered by `created_at`, then `booking_id`.
2. Optionally also reason about top movie per city — graders check the running series.

Save to `~/answers/query.sql`.
TICKET

ok "ShowSpot seeded (db-07 opening night)"
