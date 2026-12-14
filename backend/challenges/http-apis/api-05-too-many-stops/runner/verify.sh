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
before=$(curl -sS "$BASE/trips/$TRIP/stops?limit=100" | python3 -c 'import json,sys;print(len(json.load(sys.stdin).get("items",[])))')

echo "RUN create_budget_then_429"
ok_creates=0
for i in $(seq 1 10); do
  code=$(curl -sS -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' \
    -H "Idempotency-Key: budget-$i-$$" \
    -d "{\"place\":\"Stop $i\"}" "$BASE/trips/$TRIP/stops" || echo 000)
  [[ "$code" == "201" ]] && ok_creates=$((ok_creates + 1))
done
code=$(curl -sS -D /tmp/h429 -o /tmp/b429 -w '%{http_code}' -H 'Content-Type: application/json' \
  -H "Idempotency-Key: budget-over-$$" \
  -d '{"place":"Too many"}' "$BASE/trips/$TRIP/stops" || echo 000)
retry=$(python3 - <<'PY'
import re
h=open("/tmp/h429").read()
m=re.search(r"(?i)^retry-after:\s*(\d+)", h, re.M)
print(m.group(1) if m else "")
PY
)
body_code=$(python3 -c 'import json;print(json.load(open("/tmp/b429")).get("code",""))' 2>/dev/null || true)
if [[ "$ok_creates" == "10" && "$code" == "429" && -n "$retry" && "$body_code" == "rate_limited" ]]; then
  pass_case create_budget_then_429
else
  fail_case create_budget_then_429
  echo "creates=$ok_creates code=$code retry=$retry body_code=$body_code"
fi

echo "RUN rejected_creates_nothing"
after=$(curl -sS "$BASE/trips/$TRIP/stops?limit=100" | python3 -c 'import json,sys;print(len(json.load(sys.stdin).get("items",[])))')
# 10 new stops vs baseline; the 429 must not add an 11th
expect=$((before + 10))
if [[ "$after" == "$expect" ]]; then pass_case rejected_creates_nothing; else fail_case rejected_creates_nothing; echo "before=$before after=$after expect=$expect"; fi

echo "RUN get_not_rate_limited"
# Hammer GETs — must stay 200
get_ok=1
for i in $(seq 1 20); do
  code=$(curl -sS -o /dev/null -w '%{http_code}' "$BASE/trips/$TRIP/stops?limit=5" || echo 000)
  [[ "$code" == "200" ]] || { get_ok=0; break; }
done
[[ "$get_ok" == 1 ]] && pass_case get_not_rate_limited || fail_case get_not_rate_limited

echo "PHASE postexec"
kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true
fuser -k "${PORT}/tcp" 2>/dev/null || true

echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
