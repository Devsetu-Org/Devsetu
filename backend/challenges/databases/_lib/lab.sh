# Shared helpers for Databases-lab setup.sh / grade.sh. Sourced, not run.
#
# Part A: learner-owned Postgres on the Linux box (sandboxType linux, dev-box)
# with the **ShowSpot** schema. The learner writes SQL under ~/answers/ and works in
# `psql` (database `showspot`). Graders run on the backend host and reach the box only
# through in_box / box_*, never through anything the learner controls.
#
# Per-session secrets live in /root/.lab, readable only by root, and are echoed into
# ~/ticket/TASK.md for the learner.
#
# Env from the backend: LEARNER_NS, BOX_POD, BOX_CONTAINER, CHALLENGE_ID.

source "$(dirname "${BASH_SOURCE[0]}")/../../linux/_lib/lab.sh"

DBNAME=showspot
PGDATA=/home/learner/pgdata
PGHOST=/tmp
# 5433 avoids clashing with the distro postgresql service on 5432 inside linux-lab.
PGPORT=5433
PGUSER=learner
PGDATABASE=showspot
ANSWERS=/home/learner/answers
TICKET=/home/learner/ticket
SEED=/root/.lab

# psql as learner against the ShowSpot database (unaligned CSV tuples).
_psql_as_learner() {
  # usage: _psql_as_learner <extra psql args...>
  # stdin is forwarded when the caller uses box_stdin.
  local extras=("$@")
  local q
  q="$(printf '%q ' "${extras[@]}")"
  echo "export PATH=\"\$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1):\$PATH\"; \
cd /tmp && runuser -u learner -- env PGHOST=$PGHOST PGPORT=$PGPORT PGUSER=$PGUSER PGDATABASE=$PGDATABASE \
psql -h $PGHOST -p $PGPORT -U $PGUSER -d $PGDATABASE -v ON_ERROR_STOP=1 ${q}"
}

# --------------------------------------------------------------------------------------
# Plumbing
# --------------------------------------------------------------------------------------

# box_stdin '<shell command>' — like in_box, but forwards our stdin into the command.
box_stdin() {
  kubectl -n "$LEARNER_NS" exec -i "$BOX_POD" -c "$BOX_CONTAINER" -- bash -c "$1"
}

# ensure_postgres — require Postgres client/server binaries (baked into linux-lab image).
ensure_postgres() {
  box_ok 'ls -d /usr/lib/postgresql/*/bin >/dev/null 2>&1 && command -v psql >/dev/null' \
    || fail "Postgres is not installed on this machine (rebuild linux-lab with postgresql)"
  bail_if_failed
}

# Compat alias — older setup scripts still call ensure_sqlite.
ensure_sqlite() { ensure_postgres; }

# fresh_db_lab — wipe answers/ticket/seed and recreate a learner-owned Postgres + empty showspot DB.
fresh_db_lab() {
  box_script <<EOF
set -euo pipefail
export PATH="\$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1):\$PATH"
rm -rf $ANSWERS $TICKET $SEED /home/learner/legacy /home/learner/showspot.db
install -d -m 700 $SEED
install -d -o learner -g learner -m 755 $ANSWERS $TICKET

# Stop any prior learner cluster, then wipe PGDATA.
if [[ -d $PGDATA ]]; then
  runuser -u learner -- env PGDATA=$PGDATA PATH="\$PATH" \
    pg_ctl -D $PGDATA stop -m fast >/dev/null 2>&1 || true
fi
rm -rf $PGDATA
install -d -o learner -g learner -m 700 $PGDATA

runuser -u learner -- env PATH="\$PATH" \
  initdb -D $PGDATA -U $PGUSER --auth-local=trust --auth-host=trust >/tmp/initdb.out 2>&1 \
  || { echo "initdb failed"; tail -n 40 /tmp/initdb.out; exit 1; }

runuser -u learner -- env PATH="\$PATH" \
  pg_ctl -D $PGDATA -o "-p $PGPORT -k $PGHOST" -l /home/learner/pg.log start >/tmp/pg_ctl.out 2>&1 \
  || { echo "pg_ctl start failed"; tail -n 40 /tmp/pg_ctl.out /home/learner/pg.log 2>/dev/null; exit 1; }

for _ in \$(seq 1 40); do
  runuser -u learner -- env PATH="\$PATH" pg_isready -h $PGHOST -p $PGPORT -U $PGUSER >/dev/null 2>&1 && break
  sleep 0.25
done
runuser -u learner -- env PATH="\$PATH" pg_isready -h $PGHOST -p $PGPORT -U $PGUSER >/dev/null 2>&1 \
  || { echo "pg_isready failed"; exit 1; }

runuser -u learner -- env PATH="\$PATH" \
  psql -h $PGHOST -p $PGPORT -U $PGUSER -d postgres -v ON_ERROR_STOP=1 \
  -c "SELECT 1 FROM pg_database WHERE datname='$PGDATABASE'" | grep -q 1 \
  || runuser -u learner -- env PATH="\$PATH" \
       psql -h $PGHOST -p $PGPORT -U $PGUSER -d postgres -v ON_ERROR_STOP=1 \
       -c "CREATE DATABASE $PGDATABASE;"

# Shell env so a plain \`psql\` works from a login shell.
PG_BIN=\$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)
printf '%s\n' \
  'export PGHOST=/tmp' \
  'export PGPORT=5433' \
  'export PGUSER=learner' \
  'export PGDATABASE=$PGDATABASE' \
  "export PATH=\$PG_BIN:\$PATH" \
  "alias db='psql'" \
  > /home/learner/.lab_pg.env
chown learner:learner /home/learner/.lab_pg.env
# Compat: older tickets still source .showspot_pg.env
ln -sfn /home/learner/.lab_pg.env /home/learner/.showspot_pg.env
touch /home/learner/.bashrc /home/learner/.profile
for f in /home/learner/.bashrc /home/learner/.profile; do
  grep -q 'lab_pg.env\|showspot_pg.env' "\$f" 2>/dev/null \
    || printf '\n[ -f "\$HOME/.lab_pg.env" ] && . "\$HOME/.lab_pg.env"\n' >> "\$f"
done
chown learner:learner /home/learner/.bashrc /home/learner/.profile /home/learner/pg.log 2>/dev/null || true
EOF
}

# sql_learner / sql_root — run SQL from stdin against ShowSpot Postgres.
# sql_scalar / ref_rows — bare tuples, comma-separated (for graders).
sql_learner() {
  box_stdin "$(_psql_as_learner)"
}
sql_root() {
  # Same cluster ownership — root reaches it via runuser learner.
  sql_learner
}
sql_scalar() {
  box_stdin "$(_psql_as_learner -A -F',' -t)"
}
ref_rows() {
  box_stdin "$(_psql_as_learner -A -F',' -t)"
}

# write_ticket — ticket from stdin, owned by learner.
write_ticket() {
  box_write "$TICKET/TASK.md" 644 learner:learner
}

# write_seed <name> <value>  /  seed_value <name>  — grader-owned per-session values.
write_seed() {
  in_box "printf '%s\n' $(printf '%q' "$2") > $SEED/$1"
}
seed_value() {
  in_box "cat $SEED/$1 2>/dev/null" || true
}

# --------------------------------------------------------------------------------------
# Seeding
# --------------------------------------------------------------------------------------

# rand_between <lo> <hi> — inclusive.
rand_between() {
  echo $(( $1 + RANDOM % ($2 - $1 + 1) ))
}

# pick_biz_date <min-days-back> <max-days-back> — a calendar date (UTC) in the recent past.
pick_biz_date() {
  local n
  n="$(rand_between "$1" "$2")"
  in_box "date -u -d '-$n days' +%F"
}

# (Legacy orders-schema seed_core removed — Part A is ShowSpot-only.)

# use_showspot_db — point helpers at ShowSpot Postgres (default; Part A).
use_showspot_db() {
  DBNAME=showspot
  PGDATABASE=showspot
}

# use_maple_db — empty Maple Library database for optional modelling labs.
use_maple_db() {
  DBNAME=maple
  PGDATABASE=maple
}

# seed_showspot — ShowSpot schema + fixed rows for Part A (db-00…db-15).
# Simplified for newbies: no cities / screens / show_seat_prices tables.
# venues.city is plain text; seats + shows hang directly off venues.
seed_showspot() {
  use_showspot_db
  sql_learner <<'SQL'
CREATE TABLE venues (
  id   TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL
);
CREATE TABLE seats (
  id          TEXT PRIMARY KEY,
  venue_id    TEXT NOT NULL REFERENCES venues(id),
  row_label   TEXT NOT NULL,
  seat_number INTEGER NOT NULL,
  category    TEXT NOT NULL
);
CREATE TABLE movies (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  runtime_min INTEGER NOT NULL
);
CREATE TABLE shows (
  id               TEXT PRIMARY KEY,
  venue_id         TEXT NOT NULL REFERENCES venues(id),
  movie_id         TEXT NOT NULL REFERENCES movies(id),
  starts_at        TEXT NOT NULL,
  base_price_cents INTEGER NOT NULL,
  status           TEXT NOT NULL
);
CREATE TABLE customers (
  id    TEXT PRIMARY KEY,
  name  TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL
);
CREATE TABLE bookings (
  id          TEXT PRIMARY KEY,
  show_id     TEXT NOT NULL REFERENCES shows(id),
  customer_id TEXT NOT NULL REFERENCES customers(id),
  status      TEXT NOT NULL,
  total_cents INTEGER NOT NULL,
  created_at  TEXT NOT NULL
);
CREATE TABLE booking_seats (
  booking_id TEXT NOT NULL REFERENCES bookings(id),
  seat_id    TEXT NOT NULL REFERENCES seats(id),
  PRIMARY KEY (booking_id, seat_id)
);
CREATE TABLE payments (
  id           TEXT PRIMARY KEY,
  booking_id   TEXT,
  amount_cents INTEGER NOT NULL,
  status       TEXT NOT NULL,
  created_at   TEXT NOT NULL
);
CREATE TABLE refunds (
  id           TEXT PRIMARY KEY,
  booking_id   TEXT NOT NULL REFERENCES bookings(id),
  payment_id   TEXT NOT NULL REFERENCES payments(id),
  amount_cents INTEGER NOT NULL,
  created_at   TEXT NOT NULL
);

INSERT INTO venues (id, name, city) VALUES
  ('venue_galaxy', 'Galaxy Mall Cinema', 'Bengaluru'),
  ('venue_lake', 'Lakeside Multiplex', 'Bengaluru'),
  ('venue_forum', 'Forum Screens', 'Hyderabad');

-- Galaxy: A1–A4, B1–B2 (B2 never sold), vip A1, plus C-row capacity for occupancy labs
INSERT INTO seats (id, venue_id, row_label, seat_number, category) VALUES
  ('seat_g1_a1', 'venue_galaxy', 'A', 1, 'standard'),
  ('seat_g1_a2', 'venue_galaxy', 'A', 2, 'standard'),
  ('seat_g1_a3', 'venue_galaxy', 'A', 3, 'recliner'),
  ('seat_g1_a4', 'venue_galaxy', 'A', 4, 'recliner'),
  ('seat_g1_b1', 'venue_galaxy', 'B', 1, 'standard'),
  ('seat_g1_b2', 'venue_galaxy', 'B', 2, 'standard'),
  ('seat_g2_a1', 'venue_galaxy', 'A', 1, 'vip'),
  ('seat_lake_a1', 'venue_lake', 'A', 1, 'standard'),
  ('seat_forum_a1', 'venue_forum', 'A', 1, 'standard');

INSERT INTO movies (id, title, runtime_min) VALUES
  ('movie_neon', 'Neon Express', 128),
  ('movie_tide', 'Tide Runner', 110),
  ('movie_orbit', 'Orbit Night', 142);

INSERT INTO shows (id, venue_id, movie_id, starts_at, base_price_cents, status) VALUES
  ('show_galaxy_fri_1930', 'venue_galaxy', 'movie_neon', '2026-11-28 19:30:00', 35000, 'scheduled'),
  ('show_galaxy_sat_1430', 'venue_galaxy', 'movie_tide', '2026-11-29 14:30:00', 30000, 'scheduled'),
  ('show_galaxy_sat_2030', 'venue_galaxy', 'movie_orbit', '2026-11-29 20:30:00', 45000, 'scheduled'),
  ('show_lake_sun_1800', 'venue_lake', 'movie_neon', '2026-11-30 18:00:00', 32000, 'scheduled'),
  ('show_forum_mon_1900', 'venue_forum', 'movie_tide', '2026-11-24 19:00:00', 28000, 'scheduled');

INSERT INTO customers (id, name, phone, email) VALUES
  ('cust_ria', 'Ria Mehta', '9876543210', 'ria@example.com'),
  ('cust_arjun', 'Arjun Rao', '9988776655', 'arjun@example.com'),
  ('cust_neha', 'Neha Shah', '9123456780', 'neha@example.com');

-- db-01: cancelled bookings for Ria at Galaxy over weekend 28–29 Nov
INSERT INTO bookings (id, show_id, customer_id, status, total_cents, created_at) VALUES
  ('book_ria_cancel_1', 'show_galaxy_fri_1930', 'cust_ria', 'cancelled', 35000, '2026-11-28 10:15:00'),
  ('book_ria_cancel_2', 'show_galaxy_sat_1430', 'cust_ria', 'cancelled', 30000, '2026-11-29 09:05:00'),
  ('book_ria_ok', 'show_galaxy_sat_2030', 'cust_ria', 'confirmed', 45000, '2026-11-29 11:00:00'),
  ('book_arjun_door_1', 'show_galaxy_fri_1930', 'cust_arjun', 'confirmed', 70000, '2026-11-27 18:00:00'),
  ('book_arjun_door_2', 'show_galaxy_fri_1930', 'cust_arjun', 'confirmed', 35000, '2026-11-27 18:05:00'),
  ('book_neha_cancel_other', 'show_lake_sun_1800', 'cust_neha', 'cancelled', 32000, '2026-11-28 12:00:00'),
  ('book_week_galaxy_1', 'show_galaxy_fri_1930', 'cust_neha', 'confirmed', 35000, '2026-11-25 12:00:00'),
  ('book_week_galaxy_2', 'show_galaxy_sat_1430', 'cust_arjun', 'confirmed', 30000, '2026-11-26 13:00:00'),
  ('book_week_lake', 'show_lake_sun_1800', 'cust_ria', 'confirmed', 32000, '2026-11-27 14:00:00'),
  ('book_week_forum', 'show_forum_mon_1900', 'cust_neha', 'confirmed', 28000, '2026-11-24 16:00:00'),
  ('book_week_refunded', 'show_galaxy_sat_2030', 'cust_arjun', 'refunded', 45000, '2026-11-28 08:00:00');

INSERT INTO booking_seats (booking_id, seat_id) VALUES
  ('book_ria_cancel_1', 'seat_g1_a1'),
  ('book_ria_cancel_2', 'seat_g1_a2'),
  ('book_ria_ok', 'seat_g2_a1'),
  ('book_arjun_door_1', 'seat_g1_a3'),
  ('book_arjun_door_1', 'seat_g1_a4'),
  ('book_arjun_door_2', 'seat_g1_b1'),
  ('book_neha_cancel_other', 'seat_lake_a1'),
  ('book_week_galaxy_1', 'seat_g1_a1'),
  ('book_week_galaxy_2', 'seat_g1_a2'),
  ('book_week_lake', 'seat_lake_a1'),
  ('book_week_forum', 'seat_forum_a1');

-- Orphan payments (no booking) + one linked captured payment
INSERT INTO payments (id, booking_id, amount_cents, status, created_at) VALUES
  ('pay_orphan_1', NULL, 35000, 'captured', '2026-11-28 11:00:00'),
  ('pay_orphan_2', 'book_missing_zzz', 30000, 'captured', '2026-11-29 11:30:00'),
  ('pay_ok_ria', 'book_ria_ok', 45000, 'captured', '2026-11-29 11:01:00'),
  ('pay_failed', NULL, 10000, 'failed', '2026-11-28 12:00:00'),
  ('pay_refund_target', 'book_refund_me', 35000, 'captured', '2026-11-28 15:00:00');

-- Extra Galaxy capacity so occupancy labs have mostly-empty shows
INSERT INTO seats (id, venue_id, row_label, seat_number, category) VALUES
  ('seat_g1_c1', 'venue_galaxy', 'C', 1, 'standard'),
  ('seat_g1_c2', 'venue_galaxy', 'C', 2, 'standard'),
  ('seat_g1_c3', 'venue_galaxy', 'C', 3, 'standard'),
  ('seat_g1_c4', 'venue_galaxy', 'C', 4, 'standard'),
  ('seat_g1_c5', 'venue_galaxy', 'C', 5, 'standard'),
  ('seat_g1_c6', 'venue_galaxy', 'C', 6, 'standard'),
  ('seat_g1_c7', 'venue_galaxy', 'C', 7, 'standard'),
  ('seat_g1_c8', 'venue_galaxy', 'C', 8, 'standard'),
  ('seat_g1_c9', 'venue_galaxy', 'C', 9, 'standard'),
  ('seat_g1_c10', 'venue_galaxy', 'C', 10, 'standard'),
  ('seat_g1_c11', 'venue_galaxy', 'C', 11, 'standard'),
  ('seat_g1_c12', 'venue_galaxy', 'C', 12, 'standard'),
  ('seat_g1_c13', 'venue_galaxy', 'C', 13, 'standard'),
  ('seat_g1_c14', 'venue_galaxy', 'C', 14, 'standard');

-- Quiet midweek show (mostly empty) + opening-night dense sales for Neon Express
INSERT INTO shows (id, venue_id, movie_id, starts_at, base_price_cents, status) VALUES
  ('show_galaxy_wed_1100', 'venue_galaxy', 'movie_tide', '2026-11-26 11:00:00', 25000, 'scheduled'),
  ('show_lake_fri_1930', 'venue_lake', 'movie_neon', '2026-11-28 19:30:00', 32000, 'scheduled'),
  ('show_forum_fri_1930', 'venue_forum', 'movie_orbit', '2026-11-28 19:30:00', 40000, 'scheduled');

INSERT INTO customers (id, name, phone, email) VALUES
  ('cust_dev', 'Dev Singh', '9000000001', 'dev@example.com'),
  ('cust_omi', 'Omi Das', '9000000002', 'omi@example.com'),
  ('cust_lee', 'Lee Park', '9000000003', 'lee@example.com');

INSERT INTO seats (id, venue_id, row_label, seat_number, category) VALUES
  ('seat_lake_a2', 'venue_lake', 'A', 2, 'standard'),
  ('seat_lake_a3', 'venue_lake', 'A', 3, 'standard'),
  ('seat_forum_a2', 'venue_forum', 'A', 2, 'standard'),
  ('seat_forum_a3', 'venue_forum', 'A', 3, 'standard');

-- Quiet Wednesday: 1 seat → under 20% of venue capacity.
-- Extra confirmed seats on sat_2030 so it stays above 20% with venue-wide capacity.
INSERT INTO bookings (id, show_id, customer_id, status, total_cents, created_at) VALUES
  ('book_quiet_1', 'show_galaxy_wed_1100', 'cust_dev', 'confirmed', 25000, '2026-11-26 09:00:00'),
  ('book_refund_me', 'show_galaxy_fri_1930', 'cust_omi', 'confirmed', 35000, '2026-11-28 14:00:00'),
  ('book_neon_lake_1', 'show_lake_fri_1930', 'cust_ria', 'confirmed', 32000, '2026-11-28 17:05:00'),
  ('book_neon_lake_2', 'show_lake_fri_1930', 'cust_arjun', 'confirmed', 32000, '2026-11-28 17:20:00'),
  ('book_neon_lake_3', 'show_lake_fri_1930', 'cust_neha', 'confirmed', 32000, '2026-11-28 18:10:00'),
  ('book_orbit_forum_1', 'show_forum_fri_1930', 'cust_dev', 'confirmed', 40000, '2026-11-28 17:00:00'),
  ('book_orbit_forum_2', 'show_forum_fri_1930', 'cust_lee', 'confirmed', 80000, '2026-11-28 17:30:00'),
  ('book_sat_fill_1', 'show_galaxy_sat_2030', 'cust_dev', 'confirmed', 45000, '2026-11-29 12:00:00'),
  ('book_sat_fill_2', 'show_galaxy_sat_2030', 'cust_omi', 'confirmed', 90000, '2026-11-29 12:30:00');

INSERT INTO booking_seats (booking_id, seat_id) VALUES
  ('book_quiet_1', 'seat_g1_c1'),
  ('book_refund_me', 'seat_g1_c2'),
  ('book_neon_lake_1', 'seat_lake_a1'),
  ('book_neon_lake_2', 'seat_lake_a2'),
  ('book_neon_lake_3', 'seat_lake_a3'),
  ('book_orbit_forum_1', 'seat_forum_a1'),
  ('book_orbit_forum_2', 'seat_forum_a2'),
  ('book_orbit_forum_2', 'seat_forum_a3'),
  ('book_sat_fill_1', 'seat_g1_c3'),
  ('book_sat_fill_2', 'seat_g1_c4'),
  ('book_sat_fill_2', 'seat_g1_c5'),
  ('book_sat_fill_2', 'seat_g1_c6');

-- ---------------------------------------------------------------------------
-- Training volume: more catalog, seats, customers, shows, and confirmed sales.
-- Keep exactly 3 venues and exactly 3 cancelled bookings (db-00 Investigation).
-- ---------------------------------------------------------------------------
INSERT INTO movies (id, title, runtime_min) VALUES
  ('movie_monsoon', 'Monsoon Circuit', 119),
  ('movie_silver', 'Silver Platform', 134),
  ('movie_cargo', 'Cargo Lane', 101),
  ('movie_harbor', 'Harbor Lights', 126),
  ('movie_quartz', 'Quartz Hour', 98),
  ('movie_ember', 'Ember Station', 115),
  ('movie_north', 'Northbound', 137),
  ('movie_glass', 'Glass Terminal', 108);

-- Galaxy rows D–F (never-sold seats stay out of booking_seats so db-03 stays honest)
INSERT INTO seats (id, venue_id, row_label, seat_number, category)
SELECT
  'seat_g1_' || lower(r.row_label) || n.n,
  'venue_galaxy',
  r.row_label,
  n.n,
  CASE WHEN n.n <= 2 THEN 'recliner' WHEN n.n = 8 THEN 'vip' ELSE 'standard' END
FROM (VALUES ('D'), ('E'), ('F')) AS r(row_label)
CROSS JOIN generate_series(1, 10) AS n(n);

INSERT INTO seats (id, venue_id, row_label, seat_number, category)
SELECT
  'seat_lake_' || lower(r.row_label) || n.n,
  'venue_lake',
  r.row_label,
  n.n,
  CASE WHEN n.n <= 2 THEN 'recliner' ELSE 'standard' END
FROM (VALUES ('B'), ('C'), ('D')) AS r(row_label)
CROSS JOIN generate_series(1, 8) AS n(n);

INSERT INTO seats (id, venue_id, row_label, seat_number, category)
SELECT
  'seat_forum_' || lower(r.row_label) || n.n,
  'venue_forum',
  r.row_label,
  n.n,
  CASE WHEN n.n = 1 THEN 'vip' WHEN n.n <= 3 THEN 'recliner' ELSE 'standard' END
FROM (VALUES ('B'), ('C'), ('D'), ('E')) AS r(row_label)
CROSS JOIN generate_series(1, 8) AS n(n);

INSERT INTO customers (id, name, phone, email)
SELECT
  'cust_train_' || i,
  (ARRAY[
    'Asha', 'Kabir', 'Meera', 'Rohan', 'Diya', 'Vikram', 'Sana', 'Ishaan',
    'Pooja', 'Nikhil', 'Ananya', 'Farhan', 'Tara', 'Karan', 'Lavanya', 'Sameer'
  ])[1 + ((i - 1) % 16)]
    || ' '
    || (ARRAY[
      'Iyer', 'Nair', 'Kapoor', 'Joshi', 'Reddy', 'Khan', 'Das', 'Pillai',
      'Bose', 'Malhotra', 'Shetty', 'Chopra', 'Banerjee', 'Menon', 'Patil', 'Gupta'
    ])[1 + ((i - 1) % 16)],
  '91' || lpad(i::text, 8, '0'),
  'trainee' || i || '@showspot.example'
FROM generate_series(1, 80) AS i;

INSERT INTO shows (id, venue_id, movie_id, starts_at, base_price_cents, status)
SELECT
  'show_train_' || i,
  (ARRAY['venue_galaxy', 'venue_lake', 'venue_forum'])[1 + ((i - 1) % 3)],
  (ARRAY[
    'movie_neon', 'movie_tide', 'movie_orbit', 'movie_monsoon', 'movie_silver',
    'movie_cargo', 'movie_harbor', 'movie_quartz', 'movie_ember', 'movie_north', 'movie_glass'
  ])[1 + ((i - 1) % 11)],
  to_char(TIMESTAMP '2026-11-01 10:00:00' + ((i - 1) * INTERVAL '7 hours'), 'YYYY-MM-DD HH24:MI:SS'),
  25000 + ((i % 8) * 2500),
  'scheduled'
FROM generate_series(1, 48) AS i;

-- Confirmed bookings across the training shows (no new cancelled rows).
INSERT INTO bookings (id, show_id, customer_id, status, total_cents, created_at)
SELECT
  'book_train_' || i,
  'show_train_' || (1 + ((i - 1) % 48)),
  'cust_train_' || (1 + ((i - 1) % 80)),
  CASE WHEN i % 17 = 0 THEN 'refunded' ELSE 'confirmed' END,
  25000 + ((i % 8) * 2500),
  to_char(TIMESTAMP '2026-11-01 09:00:00' + ((i - 1) * INTERVAL '5 hours'), 'YYYY-MM-DD HH24:MI:SS')
FROM generate_series(1, 160) AS i;

-- One seat each on lake/forum training inventory (ids exist from the bulk seat insert).
INSERT INTO booking_seats (booking_id, seat_id)
SELECT
  'book_train_' || i,
  CASE (i % 3)
    WHEN 1 THEN 'seat_lake_b' || (1 + ((i - 1) % 8))
    WHEN 2 THEN 'seat_forum_b' || (1 + ((i - 1) % 8))
    ELSE 'seat_g1_d' || (1 + ((i - 1) % 10))
  END
FROM generate_series(1, 160) AS i
ON CONFLICT DO NOTHING;

INSERT INTO payments (id, booking_id, amount_cents, status, created_at)
SELECT
  'pay_train_' || i,
  'book_train_' || i,
  25000 + ((i % 8) * 2500),
  CASE
    WHEN i % 17 = 0 THEN 'refunded'
    WHEN i % 23 = 0 THEN 'failed'
    ELSE 'captured'
  END,
  to_char(TIMESTAMP '2026-11-01 09:05:00' + ((i - 1) * INTERVAL '5 hours'), 'YYYY-MM-DD HH24:MI:SS')
FROM generate_series(1, 160) AS i;

INSERT INTO refunds (id, booking_id, payment_id, amount_cents, created_at)
SELECT
  'ref_train_' || i,
  'book_train_' || i,
  'pay_train_' || i,
  25000 + ((i % 8) * 2500),
  to_char(TIMESTAMP '2026-11-02 12:00:00' + ((i - 1) * INTERVAL '11 hours'), 'YYYY-MM-DD HH24:MI:SS')
FROM generate_series(1, 160) AS i
WHERE i % 17 = 0;

-- A few extra orphan captured payments for LEFT JOIN practice
INSERT INTO payments (id, booking_id, amount_cents, status, created_at) VALUES
  ('pay_orphan_3', NULL, 28000, 'captured', '2026-11-20 16:00:00'),
  ('pay_orphan_4', NULL, 41000, 'captured', '2026-11-22 19:45:00'),
  ('pay_orphan_5', 'book_does_not_exist', 33000, 'captured', '2026-11-25 08:20:00');

ANALYZE;
SQL
}


# seed_showspot_phone_bulk — many customers for index / EXPLAIN labs (db-11+).
seed_showspot_phone_bulk() {
  local n=${1:-2000}
  sql_learner <<SQL
WITH RECURSIVE g(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM g WHERE i < $n)
INSERT INTO customers (id, name, phone, email)
SELECT
  'cust_bulk_' || i,
  'Bulk ' || i,
  '98' || lpad(i::text, 8, '0'),
  'bulk' || i || '@example.com'
FROM g;
ANALYZE;
SQL
}

# --------------------------------------------------------------------------------------
# Grading helpers
# --------------------------------------------------------------------------------------

# bail_if_failed — stop grading now if an earlier check failed (fail does not exit).
bail_if_failed() {
  if [[ "${_grade_failures:-0}" -gt 0 ]]; then
    exit 1
  fi
  return 0
}

# need_sql <name> — the learner's answer file exists and is not empty. Returns 1 on miss.
need_sql() {
  local name=$1
  if ! box_ok "test -f $ANSWERS/$name"; then
    fail "~/answers/$name does not exist — write your SQL there"
    return 1
  fi
  if ! box_ok "test -s $ANSWERS/$name"; then
    fail "~/answers/$name is empty"
    return 1
  fi
  return 0
}

# sql_text <name> — the learner's SQL, one line, lower-cased, `--` comments stripped.
sql_text() {
  in_box "sed -e 's/--.*\$//' $ANSWERS/$1 | tr '\n\r\t' '   ' | tr '[:upper:]' '[:lower:]'" || true
}

# sql_mentions <name> <ERE> <what> — answer text must match the (lower-case) regex.
sql_mentions() {
  local t
  t="$(sql_text "$1")"
  if [[ ! "$t" =~ $2 ]]; then
    fail "~/answers/$1 should use $3"
    return 1
  fi
  return 0
}

# sql_stmt_count <name> — number of non-empty `;`-separated statements (comments ignored).
sql_stmt_count() {
  in_box "sed -e 's/--.*\$//' $ANSWERS/$1 | tr -s '[:space:]' ' ' | awk -v RS=';' 'NF{n++} END{print n+0}'" || echo 0
}

# run_answer <name> — learner SQL, rows on stdout.
run_answer() {
  answer_rows "$1"
}

# answer_rows <name> — execute ~/answers/<name> and print CSV tuples.
answer_rows() {
  local out
  if out="$(in_box "timeout 60 bash -c $(printf '%q' "$(_psql_as_learner -A -F',' -t -f "$ANSWERS/$1")") 2>/tmp/.answer.err")"; then
    printf '%s\n' "$out"
    return 0
  fi
  return 1
}

# answer_err — first lines of the last SQL error from answer_rows.
answer_err() {
  in_box 'head -c 300 /tmp/.answer.err | tr "\n" " "' 2>/dev/null || true
}

# run_script <name> — run ~/answers/<name> with write access; discard output.
run_script() {
  in_box "timeout 60 bash -c $(printf '%q' "$(_psql_as_learner -f "$ANSWERS/$1")") >/dev/null 2>/tmp/.script.err" || true
}

# run_script_strict <name> — stop on first error (ON_ERROR_STOP already set).
run_script_strict() {
  in_box "timeout 60 bash -c $(printf '%q' "$(_psql_as_learner -f "$ANSWERS/$1")") >/dev/null 2>/tmp/.script.err"
}
script_err() {
  in_box 'head -c 300 /tmp/.script.err | tr "\n" " "' 2>/dev/null || true
}

# answer_ms <name> — wall-clock milliseconds to run ~/answers/<name>.
answer_ms() {
  in_box "s=\$(date +%s%N); timeout 120 bash -c $(printf '%q' "$(_psql_as_learner -f "$ANSWERS/$1")") >/dev/null 2>&1; e=\$(date +%s%N); echo \$(( (e - s) / 1000000 ))" || echo 999999
}

# run_ref '<sql>' — reference query (single statement / script on stdin via printf).
run_ref() {
  printf '%s\n' "$1" | ref_rows
}

# _norm_rows — stdin -> stdout: strip CR, trim fields, drop blank lines, canonical numerics.
_norm_rows() {
  awk -F',' 'BEGIN { OFS = "," }
    { sub(/\r$/, "") }
    $0 ~ /^[ \t]*$/ { next }
    { for (i = 1; i <= NF; i++) {
        f = $i
        gsub(/^[ \t]+|[ \t]+$/, "", f)
        if (f ~ /^-?[0-9]+\.[0-9]+$/) { sub(/0+$/, "", f); sub(/\.$/, "", f) }
        $i = f
      }
      print }'
}

_sorted() {
  printf '%s' "$1" | LC_ALL=C sort
}

# compare_results <label> <ordered|set> <expected> <got> — prints ok / fail.
compare_results() {
  local label=$1 mode=$2 exp=$3 got=$4 se sg ne ng missing extra
  if [[ "$mode" == set ]]; then
    exp="$(_sorted "$exp")"
    got="$(_sorted "$got")"
  fi
  if [[ "$exp" == "$got" ]]; then
    ok "$label"
    return 0
  fi
  ne="$(printf '%s' "$exp" | awk 'NF{n++} END{print n+0}')"
  ng="$(printf '%s' "$got" | awk 'NF{n++} END{print n+0}')"
  se="$(_sorted "$exp")"
  sg="$(_sorted "$got")"
  missing="$(LC_ALL=C comm -23 <(printf '%s\n' "$se") <(printf '%s\n' "$sg") | head -2 | tr '\n' '|')"
  extra="$(LC_ALL=C comm -13 <(printf '%s\n' "$se") <(printf '%s\n' "$sg") | head -2 | tr '\n' '|')"
  if [[ "$mode" == ordered && "$se" == "$sg" ]]; then
    fail "$label — right rows ($ne) but in the wrong order"
  else
    fail "$label — expected $ne rows, got $ng. Missing e.g. [${missing%|}]; unexpected e.g. [${extra%|}]"
  fi
  return 1
}

# grade_rows <answer-file> <ordered|set> <label> — reference SQL on stdin (must end in `;`).
grade_rows() {
  local name=$1 mode=$2 label=$3 ref got
  if ! ref="$(ref_rows | _norm_rows)"; then
    fail "grader could not build the reference result — reset the lab"
    return 1
  fi
  need_sql "$name" || return 1
  if ! got="$(answer_rows "$name" | _norm_rows)"; then
    fail "~/answers/$name failed to run: $(answer_err)"
    return 1
  fi
  compare_results "$label" "$mode" "$ref" "$got"
}

# plan_of '<sql>' — EXPLAIN text (Postgres).
plan_of() {
  printf 'EXPLAIN %s\n' "$1" | box_stdin "$(_psql_as_learner -A -t)"
}
