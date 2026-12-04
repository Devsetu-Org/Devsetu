#!/usr/bin/env bash
set -u
PORT="${TRAVELBUDDY_PORT:-8080}"
BASE="http://127.0.0.1:${PORT}"
ROOT="$(cd "$(dirname "$0")" && pwd)"
SVC="$ROOT/travelbuddy"
export TRAVELBUDDY_PORT="$PORT"
fail_case(){ echo "FAIL $1"; FAILED=1; }
pass_case(){ echo "PASS $1"; }
json_field(){ python3 -c 'import json,sys; d=json.load(sys.stdin); print(d.get(sys.argv[1],""))' "$1"; }

echo "PHASE wait"; echo "Waiting for resources… (runner ready)"
echo "PHASE preexec"; echo "Starting the TravelBuddy server…"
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

check_problem() {
  local name=$1 code=$2
  local ct detail status_field
  ct=$(awk 'BEGIN{IGNORECASE=1} /^Content-Type:/{print $2}' /tmp/hdrs | tr -d '\r' | cut -d\; -f1)
  status_field=$(json_field status </tmp/body 2>/dev/null || true)
  # require problem+json and fields
  if [[ "$code" != "$(json_field status </tmp/body 2>/dev/null || echo)" ]]; then
    # status field must match http code when present
    :
  fi
  if [[ "$ct" == "application/problem+json" ]] \
    && python3 -c 'import json,sys; d=json.load(open("/tmp/body"));
req=["type","title","status","detail","code"];
raise SystemExit(0 if all(k in d for k in req) else 1)'; then
    got=$(json_field status </tmp/body)
    if [[ "$got" == "$code" ]]; then
      pass_case "$name"
      return
    fi
  fi
  fail_case "$name"
  echo "code=$code ct=$ct body=$(head -c 200 /tmp/body)"
}

echo "RUN empty_name_problem"
code=$(curl -sS -D /tmp/hdrs -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -d '{"name":"  "}' "$BASE/trips" || echo 000)
check_problem empty_name_problem "$code"
# prefer 422 but accept 400 if problem shaped
code_num=$code
[[ "$code_num" == "422" || "$code_num" == "400" ]] || fail_case empty_name_status

echo "RUN trip_not_found_problem"
code=$(curl -sS -D /tmp/hdrs -o /tmp/body -w '%{http_code}' "$BASE/trips/no_such_trip" || echo 000)
[[ "$code" == "404" ]] || fail_case trip_not_found_status
check_problem trip_not_found_problem "$code"

echo "RUN unknown_path_problem"
code=$(curl -sS -D /tmp/hdrs -o /tmp/body -w '%{http_code}' "$BASE/nope" || echo 000)
[[ "$code" == "404" ]] || fail_case unknown_path_status
check_problem unknown_path_problem "$code"

echo "RUN wrong_method_problem"
code=$(curl -sS -D /tmp/hdrs -o /tmp/body -w '%{http_code}' -X POST "$BASE/trips/trip_goa" || echo 000)
[[ "$code" == "405" ]] || fail_case wrong_method_status
check_problem wrong_method_problem "$code"

echo "RUN validation_problem"
code=$(curl -sS -D /tmp/hdrs -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -d '{"date":"","place":"X"}' "$BASE/trips/trip_goa/stops" || echo 000)
[[ "$code" == "422" || "$code" == "400" ]] || fail_case validation_status
check_problem validation_problem "$code"

echo "RUN success_still_works"
code=$(curl -sS -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -d '{"name":"Problem Details Trip"}' "$BASE/trips" || echo 000)
[[ "$code" == "201" || "$code" == "200" ]] && pass_case success_still_works || fail_case success_still_works

echo "PHASE postexec"
kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true
fuser -k "${PORT}/tcp" 2>/dev/null || true
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
