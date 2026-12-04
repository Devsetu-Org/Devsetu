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
echo "PHASE preexec"; echo "Checking Investigation answers…"
ANSWERS="$ROOT/answers"
need_ans() {
  local k=$1
  [[ -f "$ANSWERS/$k" && -s "$ANSWERS/$k" ]] || { echo "FAIL investigation_$k"; echo "Fill every Investigation field, then Submit."; exit 1; }
}
need_ans calangute-create
need_ans calangute-followup
need_ans goa-weekend
need_ans media-type
need_ans shortcut-path
if ! grep -qiE 'POST[[:space:]]+/stops|/stops' "$ANSWERS/shortcut-path"; then
  echo "FAIL investigation_shortcut_path"
  echo "shortcut-path should record the undocumented path from the simulator (POST /stops)."
  exit 1
fi
echo "PASS investigation_answers"
echo "PHASE preexec"; echo "Starting the TravelBuddy server..."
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

echo "RUN long_date_422_json"
LONG=$(python3 -c 'print("x"*201)')
code=$(curl -sS -D /tmp/hdrs -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -d "{\"date\":\"$LONG\",\"place\":\"Calangute\"}" "$BASE/trips/trip_goa/stops" || echo 000)
ct=$(awk 'BEGIN{IGNORECASE=1} /^Content-Type:/{print $2}' /tmp/hdrs | tr -d '\r' | cut -d; -f1)
if [[ "$code" == "422" && "$ct" == *json* ]]; then pass_case long_date_422_json; else fail_case long_date_422_json; echo "code=$code ct=$ct"; fi

echo "RUN create_trip_201_location"
code=$(curl -sS -D /tmp/hdrs -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -d '{"name":"Kerala coast"}' "$BASE/trips" || echo 000)
loc=$(awk 'BEGIN{IGNORECASE=1} /^Location:/{print $2}' /tmp/hdrs | tr -d '\r')
if [[ "$code" == "201" && -n "$loc" ]]; then pass_case create_trip_201_location; else fail_case create_trip_201_location; echo "code=$code loc=$loc"; fi

echo "RUN text_plain_415"
code=$(curl -sS -o /tmp/body -w '%{http_code}' -H 'Content-Type: text/plain' -d 'Trip' "$BASE/trips" || echo 000)
[[ "$code" == "415" ]] && pass_case text_plain_415 || { fail_case text_plain_415; echo "got $code"; }

echo "RUN off_contract_post_stops_gone"
code=$(curl -sS -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -d '{"trip_id":"trip_himalaya","date":"2026-12-03","place":"Manali"}' "$BASE/stops" || echo 000)
if [[ "$code" == "404" || "$code" == "405" ]]; then pass_case off_contract_post_stops_gone; else fail_case off_contract_post_stops_gone; echo "got $code"; fi

echo "RUN duplicate_date_409"
curl -sS -o /dev/null -H 'Content-Type: application/json' -d '{"date":"2026-12-01","place":"Calangute"}' "$BASE/trips/trip_goa/stops" || true
code=$(curl -sS -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -d '{"date":"2026-12-01","place":"Baga"}' "$BASE/trips/trip_goa/stops" || echo 000)
[[ "$code" == "409" ]] && pass_case duplicate_date_409 || { fail_case duplicate_date_409; echo "got $code"; }

echo "RUN false_save_on_store_error"
code=$(curl -sS -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -d '{"date":"__fail__","place":"X"}' "$BASE/trips/trip_goa/stops" || echo 000)
case "$code" in
  2*) fail_case false_save_on_store_error; echo "got $code body=$(head -c 80 /tmp/body)" ;;
  *) pass_case false_save_on_store_error ;;
esac

echo "PHASE postexec"
kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true
fuser -k "${PORT}/tcp" 2>/dev/null || true
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
