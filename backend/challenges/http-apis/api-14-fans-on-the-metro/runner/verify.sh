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

echo "RUN heartbeat_ping"
rm -f /tmp/hb_out
curl -sS -N --max-time 3 "$BASE/trips/$TRIP/stream" > /tmp/hb_out 2>/dev/null || true
if grep -qE '^: ping|^event: heartbeat|: heartbeat' /tmp/hb_out 2>/dev/null; then
  pass_case heartbeat_ping
else
  fail_case heartbeat_ping
  echo "sse=$(head -c 200 /tmp/hb_out | tr '\n' '|')"
fi

echo "RUN event_has_id"
rm -f /tmp/id_out
(
  curl -sS -N --max-time 6 "$BASE/trips/$TRIP/stream" > /tmp/id_out 2>/dev/null || true
) &
SP=$!
sleep 0.5
curl -sS -o /tmp/cbody -H 'Content-Type: application/json' -H "Idempotency-Key: idchk-$$" \
  -d '{"place":"Anjuna"}' "$BASE/trips/$TRIP/stops" >/dev/null || true
sleep 1.0
kill "$SP" 2>/dev/null || true
wait "$SP" 2>/dev/null || true
if grep -qE '^id: ' /tmp/id_out 2>/dev/null && grep -q 'data:' /tmp/id_out 2>/dev/null; then
  pass_case event_has_id
  LAST_ID=$(awk '/^id: /{print $2}' /tmp/id_out | tr -d '\r' | tail -1)
else
  fail_case event_has_id
  LAST_ID=""
  echo "sse=$(head -c 240 /tmp/id_out | tr '\n' '|')"
fi

echo "RUN resume_forward_only"
# Create event A while no subscriber, record via a short subscribe first
rm -f /tmp/r1 /tmp/r2
(
  curl -sS -N --max-time 4 "$BASE/trips/$TRIP/stream" > /tmp/r1 2>/dev/null || true
) &
SP=$!
sleep 0.4
curl -sS -o /tmp/c1 -H 'Content-Type: application/json' -H "Idempotency-Key: resume-a-$$" \
  -d '{"place":"EventA"}' "$BASE/trips/$TRIP/stops" >/dev/null || true
sleep 0.8
kill "$SP" 2>/dev/null || true
wait "$SP" 2>/dev/null || true
EID=$(awk '/^id: /{print $2}' /tmp/r1 | tr -d '\r' | tail -1)
# Missed events while disconnected
curl -sS -o /tmp/c2 -H 'Content-Type: application/json' -H "Idempotency-Key: resume-b-$$" \
  -d '{"place":"EventB"}' "$BASE/trips/$TRIP/stops" >/dev/null || true
curl -sS -o /tmp/c3 -H 'Content-Type: application/json' -H "Idempotency-Key: resume-c-$$" \
  -d '{"place":"EventC"}' "$BASE/trips/$TRIP/stops" >/dev/null || true
# Reconnect with Last-Event-ID
(
  curl -sS -N --max-time 4 -H "Last-Event-ID: $EID" "$BASE/trips/$TRIP/stream" > /tmp/r2 2>/dev/null || true
) &
SP=$!
sleep 1.5
kill "$SP" 2>/dev/null || true
wait "$SP" 2>/dev/null || true
# Must see EventB/EventC once; must NOT replay EventA
has_b=$(grep -c 'EventB' /tmp/r2 2>/dev/null || echo 0)
has_c=$(grep -c 'EventC' /tmp/r2 2>/dev/null || echo 0)
has_a=$(grep -c 'EventA' /tmp/r2 2>/dev/null || echo 0)
# trim newlines from grep -c
has_b=${has_b//$'\n'/}; has_c=${has_c//$'\n'/}; has_a=${has_a//$'\n'/}
if [[ -n "$EID" && "$has_b" -ge 1 && "$has_c" -ge 1 && "$has_a" -eq 0 ]]; then
  pass_case resume_forward_only
else
  fail_case resume_forward_only
  echo "eid=$EID a=$has_a b=$has_b c=$has_c sse=$(head -c 300 /tmp/r2 | tr '\n' '|')"
fi

echo "PHASE postexec"
kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true
fuser -k "${PORT}/tcp" 2>/dev/null || true

echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
