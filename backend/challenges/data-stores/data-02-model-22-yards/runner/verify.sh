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

echo "RUN tables_exist"
missing=0
for t in leagues teams players squads squad_players matches innings balls; do
  c=$(psql_yards -Atc "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_name='$t'")
  [[ "$c" == 1 ]] || missing=1
done
[[ "$missing" == 0 ]] && pass_case tables_exist || fail_case tables_exist

echo "RUN fixture_graph"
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
INSERT INTO balls(id, innings_id, over_num, ball_num, runs, is_wicket, is_legal)
  VALUES ('b1', 'i1', 0, 1, 4, false, true);
SQL
  pass_case fixture_graph
else
  fail_case fixture_graph
fi

echo "RUN multi_season_squad"
c=$(psql_yards -Atc "SELECT count(*) FROM squad_players WHERE player_id='p1'")
[[ "$c" == 2 ]] && pass_case multi_season_squad || fail_case multi_season_squad

echo "RUN orphan_rejected"
if psql_yards <<'SQL' >/dev/null 2>&1; then
INSERT INTO balls(id, innings_id, over_num, ball_num, runs, is_wicket, is_legal)
  VALUES ('b_orphan', 'missing', 0, 1, 1, false, true);
SQL
  fail_case orphan_rejected
else
  pass_case orphan_rejected
fi

echo "PHASE postexec"; kill $(cat "$ROOT/svc.pid") 2>/dev/null || true; fuser -k "${PORT}/tcp" 2>/dev/null || true
stop_yards_postgres
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
