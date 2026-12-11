#!/usr/bin/env bash
# ShowSpot: first-day orientation — explore tables, SELECT, WHERE.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_postgres
use_showspot_db
fresh_db_lab
seed_showspot

ok "ShowSpot seeded (db-00 orient in the booking data)"
