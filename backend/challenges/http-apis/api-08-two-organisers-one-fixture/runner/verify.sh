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
[[ -f "$SVC/trips.py" ]] || { echo "FAIL trips_present"; exit 1; }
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
if [[ "$ok" != 1 ]]; then
  echo "FAIL service_health"
  echo "TravelBuddy did not answer GET /health — server failed to boot. Last lines of svc.out:"
  tail -n 40 "$ROOT/svc.out" 2>/dev/null || true
  if grep -q "No module named 'store'" "$ROOT/svc.out" 2>/dev/null; then
    echo "Hint: travelbuddy/main.py still imports store, but this lab uses db.py. Reset the workspace, then Submit again."
  fi
  exit 1
fi
echo "PASS service_health"
echo "PHASE exec"; FAILED=0

echo "RUN etag_on_get"
code=$(curl -sS -D /tmp/hdrs -o /tmp/body -w '%{http_code}' "$BASE/trips/trip_goa" || echo 000)
etag=$(grep -i '^etag:' /tmp/hdrs | head -1 | awk '{print $2}' | tr -d '\r')
if [[ "$code" == "200" && -n "$etag" ]]; then pass_case etag_on_get; else fail_case etag_on_get; echo "code=$code etag=$etag"; fi

echo "RUN stale_if_match_412"
code=$(curl -sS -o /tmp/body -w '%{http_code}' -X PATCH "$BASE/trips/trip_goa" \
  -H 'Content-Type: application/json' -H 'If-Match: "stale"' -d '{"name":"Nope"}' || echo 000)
[[ "$code" == "412" ]] && pass_case stale_if_match_412 || { fail_case stale_if_match_412; echo "got $code"; }

echo "RUN missing_if_match_428"
code=$(curl -sS -o /tmp/body -w '%{http_code}' -X PATCH "$BASE/trips/trip_goa" \
  -H 'Content-Type: application/json' -d '{"name":"Still nope"}' || echo 000)
[[ "$code" == "428" ]] && pass_case missing_if_match_428 || { fail_case missing_if_match_428; echo "got $code"; }

echo "RUN if_none_match_304"
code=$(curl -sS -D /tmp/hdrs -o /tmp/body -w '%{http_code}' "$BASE/trips/trip_goa/stops" || echo 000)
etag=$(grep -i '^etag:' /tmp/hdrs | head -1 | awk '{print $2}' | tr -d '\r')
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/trips/trip_goa/stops" -H "If-None-Match: $etag" || echo 000)
[[ "$code" == "304" ]] && pass_case if_none_match_304 || { fail_case if_none_match_304; echo "got $code etag=$etag"; }

echo "PHASE postexec"
kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true
fuser -k "${PORT}/tcp" 2>/dev/null || true

echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
