#!/usr/bin/env bash
set -u
PORT="${TRAVELBUDDY_PORT:-8080}"
BASE="http://127.0.0.1:${PORT}"
ROOT="$(cd "$(dirname "$0")" && pwd)"
SVC="$ROOT/travelbuddy"
export TRAVELBUDDY_PORT="$PORT"
fail_case(){ echo "FAIL $1"; FAILED=1; }
pass_case(){ echo "PASS $1"; }
echo "PHASE wait"; echo "Waiting for resources... (runner ready)"
echo "PHASE preexec"; echo "Starting the TravelBuddy server..."
[[ -f "$SVC/main.py" ]] || { echo "FAIL service_present"; exit 1; }
fuser -k "${PORT}/tcp" 2>/dev/null || true; sleep 0.2
cd "$SVC"
nohup python3 main.py >"$ROOT/svc.out" 2>&1 &
echo $! >"$ROOT/svc.pid"
ok=0
for _ in $(seq 1 40); do
  if curl -sf "$BASE/health" >/dev/null 2>&1; then ok=1; break; fi
  sleep 0.25
done
[[ "$ok" == 1 ]] || { echo "FAIL service_health"; tail -n 40 "$ROOT/svc.out" 2>/dev/null || true; exit 1; }
echo "PASS service_health"
echo "PHASE exec"; FAILED=0

echo "RUN rest_still_works"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/trips/trip_goa" || echo 000)
[[ "$code" == "200" ]] && pass_case rest_still_works || { fail_case rest_still_works; echo "got $code"; }

echo "RUN graphql_trip_nested"
QUERY='{"query":"{ trip(id: \"trip_goa\") { name stops { place date } } }"}'
code=$(curl -sS -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -d "$QUERY" "$BASE/graphql" || echo 000)
if [[ "$code" == "200" ]] && python3 -c 'import json;d=json.load(open("/tmp/body"));t=(d.get("data") or {}).get("trip") or {}; assert t.get("name")=="Goa week"; assert any(s.get("place")=="Calangute" for s in (t.get("stops") or []))'; then
  pass_case graphql_trip_nested
else
  fail_case graphql_trip_nested
  echo "code=$code body=$(head -c 300 /tmp/body)"
fi

echo "RUN graphql_unknown_trip"
QUERY2='{"query":"{ trip(id: \"trip_missing\") { name } }"}'
code=$(curl -sS -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -d "$QUERY2" "$BASE/graphql" || echo 000)
if [[ "$code" == "200" ]] && python3 -c 'import json;d=json.load(open("/tmp/body"));t=(d.get("data") or {}).get("trip"); assert t in (None, {}) or d.get("errors")'; then
  pass_case graphql_unknown_trip
else
  fail_case graphql_unknown_trip
  echo "code=$code body=$(head -c 300 /tmp/body)"
fi

echo "PHASE postexec"
kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true
fuser -k "${PORT}/tcp" 2>/dev/null || true
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
