#!/usr/bin/env bash
# Honesty probes for TravelBuddy — Submit starts the server and checks these.
set -u
PORT="${TRAVELBUDDY_PORT:-8080}"
BASE="http://127.0.0.1:${PORT}"
ROOT="$(cd "$(dirname "$0")" && pwd)"
SVC="$ROOT/travelbuddy"
export TRAVELBUDDY_PORT="$PORT"

fail_case(){ echo "FAIL $1"; FAILED=1; }
pass_case(){ echo "PASS $1"; }
hdr_location(){
  # curl -D dumps headers; pick Location case-insensitively
  python3 -c '
import sys
loc=""
for line in sys.stdin:
    if line.lower().startswith("location:"):
        loc=line.split(":",1)[1].strip()
        break
print(loc)
'
}

echo "PHASE wait"; echo "Waiting for resources… (runner ready)"
echo "PHASE preexec"; echo "Starting the TravelBuddy server…"
[[ -f "$SVC/main.py" && -f "$SVC/stops.py" && -f "$SVC/trips.py" ]] || { echo "FAIL service_present"; exit 1; }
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

echo "RUN stop_create_failure_not_2xx"
# Planted store failure (__fail__) must not look like Saved.
code=$(curl -sS -o /tmp/body -w '%{http_code}' \
  -H 'Content-Type: application/json' \
  -d '{"date":"__fail__","place":"Calangute"}' \
  "$BASE/trips/trip_goa/stops" || echo 000)
if [[ "$code" =~ ^2 ]]; then
  fail_case stop_create_failure_not_2xx
  echo "expected non-2xx on store failure, got $code body=$(head -c 120 /tmp/body)"
else
  pass_case stop_create_failure_not_2xx
fi

echo "RUN stop_create_failure_not_persisted"
list=$(curl -sS "$BASE/trips/trip_goa/stops" 2>/dev/null || true)
if echo "$list" | grep -q 'Calangute'; then
  fail_case stop_create_failure_not_persisted
  echo "Calangute should not appear after failed create"
else
  pass_case stop_create_failure_not_persisted
fi

echo "RUN trip_create_has_location"
rm -f /tmp/trip_hdrs
code=$(curl -sS -D /tmp/trip_hdrs -o /tmp/body -w '%{http_code}' \
  -H 'Content-Type: application/json' \
  -d '{"name":"Goa Weekend"}' \
  "$BASE/trips" || echo 000)
loc=$(hdr_location </tmp/trip_hdrs)
if [[ "$code" == "201" && -n "$loc" ]]; then
  pass_case trip_create_has_location
else
  fail_case trip_create_has_location
  echo "expected 201 + Location, got code=$code Location=$loc body=$(head -c 120 /tmp/body)"
fi

echo "RUN stop_create_has_location"
rm -f /tmp/stop_hdrs
code=$(curl -sS -D /tmp/stop_hdrs -o /tmp/body -w '%{http_code}' \
  -H 'Content-Type: application/json' \
  -d '{"date":"2026-12-15","place":"Calangute Beach"}' \
  "$BASE/trips/trip_goa/stops" || echo 000)
loc=$(hdr_location </tmp/stop_hdrs)
sid=$(python3 -c 'import json,sys; print(json.load(open("/tmp/body")).get("id",""))' 2>/dev/null || true)
if [[ "$code" == "201" && -n "$loc" && -n "$sid" ]]; then
  pass_case stop_create_has_location
else
  fail_case stop_create_has_location
  echo "expected 201 + Location, got code=$code Location=$loc body=$(head -c 120 /tmp/body)"
fi

echo "RUN reject_non_json_415"
code=$(curl -sS -o /tmp/body -w '%{http_code}' \
  -H 'Content-Type: text/plain' \
  -d 'Trip' \
  "$BASE/trips" || echo 000)
if [[ "$code" == "415" ]]; then
  pass_case reject_non_json_415
else
  fail_case reject_non_json_415
  echo "expected 415 for text/plain body, got $code"
fi

echo "PHASE postexec"
kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true
fuser -k "${PORT}/tcp" 2>/dev/null || true

echo "PHASE check"
if [[ "$FAILED" -ne 0 ]]; then
  echo "Run failed."
  exit 1
fi
echo "Run succeeded."
exit 0
