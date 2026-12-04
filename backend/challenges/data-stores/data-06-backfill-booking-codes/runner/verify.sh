#!/usr/bin/env bash
set -u
ROOT="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source=/dev/null
source "$ROOT/../../_lib/pg_runner.sh"
PORT="${MATCH_PORT:-8080}"
BASE="http://127.0.0.1:${PORT}"
SVC="$ROOT/match-service"
export PGDATABASE="${PGDATABASE:-showspot}"
export SHOWSPOT_LAB="data-06-backfill-booking-codes"
export MATCH_PORT="$PORT" PGHOST PGPORT PGDATABASE PGUSER PGDATA
fail_case(){ echo "FAIL $1"; FAILED=1; }
pass_case(){ echo "PASS $1"; }

echo "PHASE wait"; echo "Waiting for resources… (runner ready)"
echo "PHASE preexec"; echo "Starting Postgres + booking-service…"
[[ -f "$SVC/main.py" ]] || { echo "FAIL service_present"; exit 1; }

rm -rf "${PGDATA:-$HOME/pgdata}"
start_yards_postgres || exit 1
ensure_pg_path || true
psql_yards -v ON_ERROR_STOP=1 -f "$ROOT/../../_lib/showspot_init.sql" >/dev/null
psql_yards -v ON_ERROR_STOP=1 <<'SQL' >/dev/null

INSERT INTO cities(id, name) VALUES ('city_blr', 'Bengaluru') ON CONFLICT DO NOTHING;
INSERT INTO venues(id, city_id, name) VALUES ('ven_galaxy', 'city_blr', 'Galaxy Mall Cinema') ON CONFLICT DO NOTHING;
INSERT INTO screens(id, venue_id, name) VALUES ('scr_1', 'ven_galaxy', 'Screen 1') ON CONFLICT DO NOTHING;
INSERT INTO seats(id, screen_id, row_label, seat_number, category) VALUES
  ('seat_a1', 'scr_1', 'A', 1, 'standard'),
  ('seat_a2', 'scr_1', 'A', 2, 'standard'),
  ('seat_r1', 'scr_1', 'R', 1, 'recliner'),
  ('seat_r2', 'scr_1', 'R', 2, 'recliner')
ON CONFLICT DO NOTHING;
INSERT INTO movies(id, title, runtime_min) VALUES ('mov_neon', 'Neon Nights', 130) ON CONFLICT DO NOTHING;
INSERT INTO shows(id, screen_id, movie_id, starts_at, base_price_cents, status, seats_sold) VALUES
  ('show_galaxy_fri_1930', 'scr_1', 'mov_neon', '2026-12-05 19:30:00+00', 45000, 'scheduled', 0)
ON CONFLICT DO NOTHING;
INSERT INTO customers(id, name, phone, email) VALUES
  ('cust_ana', 'Ana', '9876543210', 'ana@example.com'),
  ('cust_ben', 'Ben', '9876500001', 'ben@example.com')
ON CONFLICT DO NOTHING;

SQL

fuser -k "${PORT}/tcp" 2>/dev/null || true; sleep 0.2
cd "$SVC"
nohup env SHOWSPOT_LAB="$SHOWSPOT_LAB" MATCH_PORT="$PORT" PGDATABASE="$PGDATABASE" PGHOST="$PGHOST" PGPORT="$PGPORT" PGUSER="$PGUSER" \
  python3 main.py >"$ROOT/svc.out" 2>&1 &
echo $! >"$ROOT/svc.pid"
ok=0; for _ in $(seq 1 60); do curl -sf "$BASE/health" >/dev/null && ok=1 && break; sleep 0.25; done
[[ "$ok" == 1 ]] || { echo "FAIL service_health"; tail -n 80 "$ROOT/svc.out"; stop_yards_postgres; exit 1; }
echo "PASS service_health"
echo "PHASE exec"; FAILED=0


psql_yards -c "INSERT INTO bookings(id, show_id, customer_id, status, total_cents, code) VALUES ('b_old1','show_galaxy_fri_1930','cust_ana','confirmed',100,NULL),('b_old2','show_galaxy_fri_1930','cust_ben','confirmed',100,NULL) ON CONFLICT DO NOTHING" >/dev/null

echo "RUN backfill_codes"
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST "$BASE/admin/backfill-codes" || echo 000)
[[ "$code" == 200 ]] && pass_case backfill_codes || fail_case backfill_codes

echo "RUN all_codes_present"
n=$(psql_yards -Atc "SELECT count(*) FROM bookings WHERE code IS NULL")
[[ "$n" == 0 ]] && pass_case all_codes_present || fail_case all_codes_present

echo "RUN codes_unique"
d=$(psql_yards -Atc "SELECT count(*) FROM (SELECT code, count(*) c FROM bookings WHERE code IS NOT NULL GROUP BY code HAVING count(*)>1) t")
[[ "$d" == 0 ]] && pass_case codes_unique || fail_case codes_unique


echo "PHASE postexec"; kill $(cat "$ROOT/svc.pid") 2>/dev/null || true; fuser -k "${PORT}/tcp" 2>/dev/null || true
stop_yards_postgres
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
