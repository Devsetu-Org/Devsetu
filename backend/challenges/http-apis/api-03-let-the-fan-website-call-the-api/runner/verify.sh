#!/usr/bin/env bash
set -u
PORT="${TRAVELBUDDY_PORT:-8080}"
BASE="http://127.0.0.1:${PORT}"
ROOT="$(cd "$(dirname "$0")" && pwd)"
SVC="$ROOT/travelbuddy"
export TRAVELBUDDY_PORT="$PORT"
fail_case(){ echo "FAIL $1"; FAILED=1; }
pass_case(){ echo "PASS $1"; }
echo "PHASE wait"; echo "Waiting for resources… (runner ready)"
echo "PHASE preexec"; echo "Starting the TravelBuddy server…"
[[ -f "$SVC/main.py" ]] || { echo "FAIL service_present"; exit 1; }
[[ -f "$SVC/db.py" ]] || { echo "FAIL store_present"; exit 1; }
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

echo "RUN cors_preflight_app_origin"
code=$(curl -sS -D /tmp/hdrs -o /tmp/body -w '%{http_code}' -X OPTIONS "$BASE/trips" \
  -H 'Origin: http://localhost:5173' \
  -H 'Access-Control-Request-Method: POST' \
  -H 'Access-Control-Request-Headers: content-type' || echo 000)
acao=$(awk 'BEGIN{IGNORECASE=1} /^Access-Control-Allow-Origin:/{print $2}' /tmp/hdrs | tr -d '\r')
acac=$(awk 'BEGIN{IGNORECASE=1} /^Access-Control-Allow-Credentials:/{print $2}' /tmp/hdrs | tr -d '\r')
if [[ "$code" == "204" || "$code" == "200" ]] && [[ "$acao" == "http://localhost:5173" ]] && [[ "$acac" == "true" ]]; then
  pass_case cors_preflight_app_origin
else
  fail_case cors_preflight_app_origin; echo "code=$code acao=$acao acac=$acac"
fi

echo "RUN cors_evil_denied"
code=$(curl -sS -D /tmp/hdrs -o /tmp/body -w '%{http_code}' "$BASE/trips" -H 'Origin: http://localhost:9999' || echo 000)
acao=$(awk 'BEGIN{IGNORECASE=1} /^Access-Control-Allow-Origin:/{print $2}' /tmp/hdrs | tr -d '\r')
if [[ "$acao" != "http://localhost:9999" && "$acao" != "*" ]]; then pass_case cors_evil_denied; else fail_case cors_evil_denied; echo "acao=$acao"; fi

echo "RUN problem_details_empty_date"
code=$(curl -sS -D /tmp/hdrs -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -H 'Origin: http://localhost:5173' \
  -d '{"date":"","place":"X"}' "$BASE/trips/trip_goa/stops" || echo 000)
ct=$(awk 'BEGIN{IGNORECASE=1} /^Content-Type:/{print $2}' /tmp/hdrs | tr -d '\r')
acao=$(awk 'BEGIN{IGNORECASE=1} /^Access-Control-Allow-Origin:/{print $2}' /tmp/hdrs | tr -d '\r')
if [[ "$code" == "422" && "$ct" == *problem+json* ]] && grep -qE 'date_empty|empty_date' /tmp/body && [[ "$acao" == "http://localhost:5173" ]]; then
  pass_case problem_details_empty_date
else
  fail_case problem_details_empty_date; echo "code=$code ct=$ct acao=$acao body=$(head -c 160 /tmp/body)"
fi

echo "PHASE postexec"
kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true
fuser -k "${PORT}/tcp" 2>/dev/null || true
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
