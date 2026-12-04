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
echo "PHASE preexec"; echo "Starting empty Postgres server (no app database yet)…"
[[ -f "$SVC/main.py" || -f "$SVC/main.go" ]] || { echo "FAIL service_present"; exit 1; }

# Fresh cluster each job: drop leftover data dir so yards is not pre-created.
rm -rf "${PGDATA:-$HOME/pgdata}"
start_postgres_server || exit 1
export MATCH_PORT="$PORT" PGHOST PGPORT PGDATABASE PGUSER PGDATA
ensure_pg_path || true

# Prove yards does not exist yet
if psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d postgres -tc "SELECT 1 FROM pg_database WHERE datname='yards'" | grep -q 1; then
  echo "FAIL yards_should_start_missing"
  stop_yards_postgres
  exit 1
fi
echo "PASS yards_absent_before_boot"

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
[[ "$ok" == 1 ]] || { echo "FAIL service_health"; tail -n 80 "$ROOT/svc.out"; stop_yards_postgres; exit 1; }
echo "PASS service_health"
echo "PHASE exec"; FAILED=0

echo "RUN yards_database_created"
if psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d postgres -tc "SELECT 1 FROM pg_database WHERE datname='yards'" | grep -q 1; then
  pass_case yards_database_created
else
  fail_case yards_database_created
fi

echo "RUN app_meta_table"
c=$(psql_yards -Atc "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_name='app_meta'" 2>/dev/null || echo 0)
[[ "$c" == 1 ]] && pass_case app_meta_table || fail_case app_meta_table

echo "RUN db_ping_200"
code=$(curl -sS -o /tmp/b -w '%{http_code}' "$BASE/db/ping" || echo 000)
if [[ "$code" == 200 ]] && python3 -c 'import json; d=json.load(open("/tmp/b")); assert d.get("ok") is True' 2>/dev/null; then
  pass_case db_ping_200
else
  fail_case db_ping_200
  echo "code=$code body=$(head -c200 /tmp/b)"
fi

echo "PHASE postexec"; kill $(cat "$ROOT/svc.pid") 2>/dev/null || true; fuser -k "${PORT}/tcp" 2>/dev/null || true
stop_yards_postgres
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
