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
[[ -f "$SVC/db.py" ]] || { echo "FAIL db_present"; exit 1; }
[[ -f "$SVC/stream.py" ]] || { echo "FAIL stream_present"; exit 1; }
[[ -f "$SVC/stops.py" ]] || { echo "FAIL stops_present"; exit 1; }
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

TRIP=trip_goa

echo "RUN unknown_trip_stream_404"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/trips/no_such_trip/stream" || echo 000)
[[ "$code" == "404" ]] && pass_case unknown_trip_stream_404 || { fail_case unknown_trip_stream_404; echo "got $code"; }

echo "RUN sse_content_type"
# Short read of stream headers only
code=$(curl -sS -D /tmp/shdr -o /dev/null -w '%{http_code}' --max-time 2 "$BASE/trips/$TRIP/stream" || echo 000)
ctype=$(awk 'BEGIN{IGNORECASE=1} /^content-type:/{print $2}' /tmp/shdr | tr -d '\r' | head -1)
if [[ "$ctype" == text/event-stream* ]]; then
  pass_case sse_content_type
else
  # 404/501 also fail — stream must exist
  fail_case sse_content_type; echo "code=$code ctype=$ctype"
fi

echo "RUN stop_create_pushes_event"
rm -f /tmp/sse_out /tmp/sse_err
# Background subscriber
(
  curl -sS -N --max-time 8 "$BASE/trips/$TRIP/stream" > /tmp/sse_out 2>/tmp/sse_err || true
) &
SSEPID=$!
sleep 0.6
# Create a stop while subscribed
code=$(curl -sS -o /tmp/cbody -w '%{http_code}' -H 'Content-Type: application/json' \
  -H "Idempotency-Key: sse-create-$$" \
  -d '{"place":"Calangute"}' "$BASE/trips/$TRIP/stops" || echo 000)
sid=$(python3 -c 'import json;print(json.load(open("/tmp/cbody")).get("id",""))' 2>/dev/null || true)
sleep 1.2
kill "$SSEPID" 2>/dev/null || true
wait "$SSEPID" 2>/dev/null || true
# Expect a data: line mentioning the stop id or place
if [[ "$code" == "201" && -n "$sid" ]] && grep -q "data:" /tmp/sse_out 2>/dev/null \
  && grep -E -q "$sid|Calangute" /tmp/sse_out 2>/dev/null; then
  pass_case stop_create_pushes_event
else
  fail_case stop_create_pushes_event
  echo "create=$code sid=$sid sse=$(head -c 300 /tmp/sse_out 2>/dev/null | tr '\n' ' ')"
fi

echo "PHASE postexec"
kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true
fuser -k "${PORT}/tcp" 2>/dev/null || true

echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
