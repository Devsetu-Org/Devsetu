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
[[ -f "$SVC/db.py" && -f "$SVC/trips.py" ]] || { echo "FAIL store_present"; exit 1; }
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

echo "RUN get_seed_trip_200"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/trips/trip_goa" || echo 000)
name=$(json_field name </tmp/body 2>/dev/null || true)
if [[ "$code" == "200" && "$name" == "Goa week" ]]; then pass_case get_seed_trip_200
else fail_case get_seed_trip_200; echo "code=$code body=$(head -c 200 /tmp/body)"; fi

echo "RUN get_missing_trip_404"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/trips/trip_missing" || echo 000)
[[ "$code" == "404" ]] && pass_case get_missing_trip_404 || { fail_case get_missing_trip_404; echo "got $code"; }

echo "RUN create_trip_201_location"
code=$(curl -sS -o /tmp/body -w '%{http_code}' -D /tmp/hdrs \
  -H 'Content-Type: application/json' \
  -d '{"name":"Kerala backwaters"}' \
  "$BASE/trips" || echo 000)
loc=$(awk 'BEGIN{IGNORECASE=1} /^Location:/{print $2}' /tmp/hdrs | tr -d '\r')
new_id=$(json_field id </tmp/body 2>/dev/null || true)
if [[ "$code" == "201" && -n "$new_id" && "$loc" == "/trips/$new_id" ]]; then
  pass_case create_trip_201_location
else
  fail_case create_trip_201_location
  echo "code=$code loc=$loc body=$(head -c 200 /tmp/body)"
fi

echo "RUN duplicate_trip_name_409"
code=$(curl -sS -o /tmp/body -w '%{http_code}' \
  -H 'Content-Type: application/json' \
  -d '{"name":"Kerala backwaters"}' \
  "$BASE/trips" || echo 000)
[[ "$code" == "409" ]] && pass_case duplicate_trip_name_409 || { fail_case duplicate_trip_name_409; echo "got $code"; }

echo "RUN empty_trip_name_422"
code=$(curl -sS -o /tmp/body -w '%{http_code}' \
  -H 'Content-Type: application/json' \
  -d '{"name":"  "}' \
  "$BASE/trips" || echo 000)
[[ "$code" == "422" ]] && pass_case empty_trip_name_422 || { fail_case empty_trip_name_422; echo "got $code"; }

echo "RUN bad_json_400"
code=$(curl -sS -o /tmp/body -w '%{http_code}' \
  -H 'Content-Type: application/json' \
  -d '{not-json' \
  "$BASE/trips" || echo 000)
[[ "$code" == "400" ]] && pass_case bad_json_400 || { fail_case bad_json_400; echo "got $code"; }

echo "RUN rename_trip_200"
code=$(curl -sS -o /tmp/body -w '%{http_code}' \
  -H 'Content-Type: application/json' \
  -d '{"name":"Kerala coast"}' \
  -X PATCH \
  "$BASE/trips/$new_id" || echo 000)
name=$(json_field name </tmp/body 2>/dev/null || true)
if [[ "$code" == "200" && "$name" == "Kerala coast" ]]; then pass_case rename_trip_200
else fail_case rename_trip_200; echo "code=$code body=$(head -c 200 /tmp/body)"; fi

echo "RUN list_trips_200"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/trips" || echo 000)
if [[ "$code" == "200" ]] && grep -q "$new_id" /tmp/body; then pass_case list_trips_200
else fail_case list_trips_200; echo "code=$code body=$(head -c 200 /tmp/body)"; fi

echo "RUN delete_trip_204"
code=$(curl -sS -o /tmp/body -w '%{http_code}' -X DELETE "$BASE/trips/$new_id" || echo 000)
[[ "$code" == "204" ]] && pass_case delete_trip_204 || { fail_case delete_trip_204; echo "got $code"; }

echo "RUN deleted_trip_404"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/trips/$new_id" || echo 000)
[[ "$code" == "404" ]] && pass_case deleted_trip_404 || { fail_case deleted_trip_404; echo "got $code"; }

echo "RUN wrong_method_405"
code=$(curl -sS -o /tmp/body -w '%{http_code}' -X POST "$BASE/trips/trip_goa" || echo 000)
[[ "$code" == "405" ]] && pass_case wrong_method_405 || { fail_case wrong_method_405; echo "got $code"; }

echo "RUN unknown_path_404"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/nope" || echo 000)
[[ "$code" == "404" ]] && pass_case unknown_path_404 || { fail_case unknown_path_404; echo "got $code"; }

echo "PHASE postexec"
kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true
fuser -k "${PORT}/tcp" 2>/dev/null || true
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
