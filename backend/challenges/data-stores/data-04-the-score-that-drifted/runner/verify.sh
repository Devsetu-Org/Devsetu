#!/usr/bin/env bash
set -u
ROOT="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source=/dev/null
source "$ROOT/../../_lib/pg_runner.sh"
PORT="${MATCH_PORT:-8080}"
BASE="http://127.0.0.1:${PORT}"
SVC="$ROOT/match-service"
fail_case(){ echo "FAIL $1"; FAILED=1; }
pass_case(){ echo "PASS $1"; }

echo "PHASE wait"; echo "Waiting for resources… (runner ready)"
echo "PHASE preexec"; echo "Starting Postgres + match-service…"
[[ -f "$SVC/main.py" || -f "$SVC/main.go" ]] || { echo "FAIL service_present"; exit 1; }

start_yards_postgres || exit 1
export MATCH_PORT="$PORT" PGHOST PGPORT PGDATABASE PGUSER PGDATA
ensure_pg_path || true

fuser -k "${PORT}/tcp" 2>/dev/null || true; sleep 0.2
LANG="$(tr -d '[:space:]' < "$ROOT/LANGUAGE" 2>/dev/null || true)"
[[ -z "$LANG" ]] && { [[ -f "$SVC/main.go" && ! -f "$SVC/main.py" ]] && LANG=go || LANG=python; }
cd "$SVC"
if [[ "$LANG" == go ]] && command -v go >/dev/null; then
  nohup go run -mod=vendor . >"$ROOT/svc.out" 2>&1 &
else
  nohup python3 main.py >"$ROOT/svc.out" 2>&1 &
fi
echo $! >"$ROOT/svc.pid"
ok=0; for _ in $(seq 1 60); do curl -sf "$BASE/health" >/dev/null && ok=1 && break; sleep 0.25; done
[[ "$ok" == 1 ]] || { echo "FAIL service_health"; tail -n 60 "$ROOT/svc.out"; stop_yards_postgres; exit 1; }
echo "PASS service_health"
echo "PHASE exec"; FAILED=0

echo "RUN seed"
if psql_yards <<'SQL' >/dev/null; then
INSERT INTO leagues(id, name) VALUES ('lg1', 'Corp Cup') ON CONFLICT DO NOTHING;
INSERT INTO teams(id, league_id, name) VALUES ('t1', 'lg1', 'Alpha'), ('t2', 'lg1', 'Beta') ON CONFLICT DO NOTHING;
INSERT INTO players(id, display_name) VALUES ('p1', 'Ada') ON CONFLICT DO NOTHING;
INSERT INTO squads(id, league_id, team_id, season) VALUES ('s1', 'lg1', 't1', '2026'), ('s2', 'lg1', 't1', '2027') ON CONFLICT DO NOTHING;
INSERT INTO squad_players(squad_id, player_id) VALUES ('s1', 'p1'), ('s2', 'p1') ON CONFLICT DO NOTHING;
INSERT INTO matches(id, league_id, home_team_id, away_team_id, status)
  VALUES ('m1', 'lg1', 't1', 't2', 'live') ON CONFLICT DO NOTHING;
INSERT INTO innings(id, match_id, batting_team_id, total_runs, wickets)
  VALUES ('i1', 'm1', 't1', 0, 0) ON CONFLICT DO NOTHING;
INSERT INTO balls(id, innings_id, over_num, ball_num, runs, is_wicket, is_legal) VALUES
  ('b1', 'i1', 0, 1, 1, false, true),
  ('b2', 'i1', 0, 2, 4, false, true)
ON CONFLICT DO NOTHING;
SQL
  pass_case seed
else
  fail_case seed
fi
psql_yards -c "UPDATE innings SET total_runs = (SELECT COALESCE(SUM(runs),0) FROM balls WHERE innings_id='i1') WHERE id='i1'" >/dev/null

echo "RUN record_increments_total"
before=$(curl -sf "$BASE/innings/i1/total" | python3 -c 'import sys,json; print(json.load(sys.stdin)["total_runs"])')
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' \
  -d '{"id":"b_new","over_num":0,"ball_num":3,"runs":6}' "$BASE/innings/i1/balls" || echo 000)
after=$(curl -sf "$BASE/innings/i1/total" | python3 -c 'import sys,json; print(json.load(sys.stdin)["total_runs"])')
sum=$(psql_yards -Atc "SELECT COALESCE(SUM(runs),0) FROM balls WHERE innings_id='i1'")
if [[ "$code" == 201 && "$after" == "$sum" && "$after" -eq $((before + 6)) ]]; then
  pass_case record_increments_total
else
  fail_case record_increments_total
  echo "code=$code before=$before after=$after sum=$sum"
fi

echo "PHASE postexec"; kill $(cat "$ROOT/svc.pid") 2>/dev/null || true; fuser -k "${PORT}/tcp" 2>/dev/null || true
stop_yards_postgres
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
