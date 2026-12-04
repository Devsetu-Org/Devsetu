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
[[ -f "$SVC/main.py" && -f "$SVC/stops.py" && -f "$SVC/profile.py" ]] || { echo "FAIL service_present"; exit 1; }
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

echo "RUN create_stop_201"
code=$(curl -sS -o /tmp/body -w '%{http_code}' -D /tmp/hdrs \
  -H 'Content-Type: application/json' \
  -d '{"date":"2026-12-01","place":"Calangute"}' \
  "$BASE/trips/trip_goa/stops" || echo 000)
loc=$(awk 'BEGIN{IGNORECASE=1} /^Location:/{print $2}' /tmp/hdrs | tr -d '\r')
sid=$(json_field id </tmp/body 2>/dev/null || true)
if [[ "$code" == "201" && -n "$sid" && "$loc" == "/stops/$sid" ]]; then pass_case create_stop_201
else fail_case create_stop_201; echo "code=$code loc=$loc body=$(head -c 200 /tmp/body)"; fi

echo "RUN duplicate_stop_date_409"
code=$(curl -sS -o /tmp/body -w '%{http_code}' \
  -H 'Content-Type: application/json' \
  -d '{"date":"2026-12-01","place":"Baga"}' \
  "$BASE/trips/trip_goa/stops" || echo 000)
[[ "$code" == "409" ]] && pass_case duplicate_stop_date_409 || { fail_case duplicate_stop_date_409; echo "got $code"; }

echo "RUN list_stops_200"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/trips/trip_goa/stops" || echo 000)
if [[ "$code" == "200" ]] && grep -q "$sid" /tmp/body; then pass_case list_stops_200
else fail_case list_stops_200; echo "code=$code body=$(head -c 200 /tmp/body)"; fi

echo "RUN delete_stop_204"
code=$(curl -sS -o /tmp/body -w '%{http_code}' -X DELETE "$BASE/stops/$sid" || echo 000)
[[ "$code" == "204" ]] && pass_case delete_stop_204 || { fail_case delete_stop_204; echo "got $code"; }

echo "RUN get_profile_200"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/profile" || echo 000)
[[ "$code" == "200" ]] && pass_case get_profile_200 || { fail_case get_profile_200; echo "got $code"; }

echo "RUN patch_profile_200"
code=$(curl -sS -o /tmp/body -w '%{http_code}' \
  -H 'Content-Type: application/json' -X PATCH \
  -d '{"display_name":"Ada"}' \
  "$BASE/profile" || echo 000)
name=$(json_field display_name </tmp/body 2>/dev/null || true)
if [[ "$code" == "200" && "$name" == "Ada" ]]; then pass_case patch_profile_200
else fail_case patch_profile_200; echo "code=$code body=$(head -c 200 /tmp/body)"; fi

echo "RUN empty_display_name_422"
code=$(curl -sS -o /tmp/body -w '%{http_code}' \
  -H 'Content-Type: application/json' -X PATCH \
  -d '{"display_name":"  "}' \
  "$BASE/profile" || echo 000)
[[ "$code" == "422" ]] && pass_case empty_display_name_422 || { fail_case empty_display_name_422; echo "got $code"; }

echo "RUN trips_still_work"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/trips/trip_goa" || echo 000)
[[ "$code" == "200" ]] && pass_case trips_still_work || { fail_case trips_still_work; echo "got $code"; }

echo "PHASE postexec"
kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true
fuser -k "${PORT}/tcp" 2>/dev/null || true
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
