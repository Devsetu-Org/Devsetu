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
[[ -f "$SVC/store.py" ]] || { echo "FAIL store_present"; exit 1; }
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

echo "RUN v2_date_at"
# create via v1
code=$(curl -sS -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -H 'Idempotency-Key: due1' \
  -d '{"place":"Remind","when":"tomorrow 5pm"}' "$BASE/v1/trips/trip_goa/stops" || echo 000)
# if v1 not implemented yet, try unversioned then read v2
if [[ "$code" != "201" ]]; then
  code=$(curl -sS -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -H 'Idempotency-Key: due1b' \
    -d '{"place":"Remind","when":"tomorrow 5pm"}' "$BASE/trips/trip_goa/stops" || echo 000)
fi
tid=$(python3 -c 'import json;print(json.load(open("/tmp/body")).get("id",""))')
code=$(curl -sS -D /tmp/hdrs -o /tmp/body -w '%{http_code}' "$BASE/v2/stops/$tid" || echo 000)
if [[ "$code" == "200" ]] && python3 -c 'import json;d=json.load(open("/tmp/body"));assert d.get("date_at");assert "when" not in d or d.get("when") in (None,"")'; then
  pass_case v2_date_at
else
  fail_case v2_date_at; echo "code=$code tid=$tid body=$(head -c 160 /tmp/body)"
fi

echo "RUN v1_deprecation_headers"
code=$(curl -sS -D /tmp/hdrs -o /tmp/body -w '%{http_code}' "$BASE/v1/trips/trip_goa" || echo 000)
dep=$(awk 'BEGIN{IGNORECASE=1} /^Deprecation:/{print $2}' /tmp/hdrs | tr -d '\r')
if [[ "$code" == "200" && -n "$dep" ]]; then pass_case v1_deprecation_headers; else fail_case v1_deprecation_headers; echo "code=$code dep=$dep"; fi

echo "RUN unknown_version_404"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/v3/trips" || echo 000)
[[ "$code" == "404" ]] && pass_case unknown_version_404 || { fail_case unknown_version_404; echo "got $code"; }

echo "PHASE postexec"
kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true
fuser -k "${PORT}/tcp" 2>/dev/null || true

echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
