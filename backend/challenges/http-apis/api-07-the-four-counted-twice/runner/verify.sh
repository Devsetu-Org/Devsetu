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

echo "RUN idempotency_replay"
key="k-$(date +%s)"
code1=$(curl -sS -D /tmp/h1 -o /tmp/b1 -w '%{http_code}' -H "Content-Type: application/json" -H "Idempotency-Key: $key" \
  -d '{"place":"Calangute"}' "$BASE/trips/trip_goa/stops" || echo 000)
code2=$(curl -sS -D /tmp/h2 -o /tmp/b2 -w '%{http_code}' -H "Content-Type: application/json" -H "Idempotency-Key: $key" \
  -d '{"place":"Calangute"}' "$BASE/trips/trip_goa/stops" || echo 000)
id1=$(python3 -c 'import json;print(json.load(open("/tmp/b1")).get("id",""))')
id2=$(python3 -c 'import json;print(json.load(open("/tmp/b2")).get("id",""))')
if [[ "$code1" == "201" && "$code2" == "201" && "$id1" == "$id2" && -n "$id1" ]]; then pass_case idempotency_replay; else fail_case idempotency_replay; echo "$code1 $code2 $id1 $id2"; fi

echo "RUN missing_key_400"
code=$(curl -sS -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -d '{"place":"No key"}' "$BASE/trips/trip_goa/stops" || echo 000)
[[ "$code" == "400" ]] && pass_case missing_key_400 || { fail_case missing_key_400; echo "got $code"; }

echo "RUN set_done_not_toggle"
tid=$(python3 -c 'import json;print(json.load(open("/tmp/b1"))["id"])')
curl -sS -o /dev/null -X PATCH -H 'Content-Type: application/json' -d '{"visited":true}' "$BASE/stops/$tid"
curl -sS -o /tmp/body -X PATCH -H 'Content-Type: application/json' -d '{"visited":true}' "$BASE/stops/$tid"
visited=$(python3 -c 'import json;print(json.load(open("/tmp/body")).get("visited"))')
code=$(curl -sS -o /tmp/body -w '%{http_code}' -X PATCH -H 'Content-Type: application/json' -d '{"toggle_visited":true}' "$BASE/stops/$tid" || echo 000)
if [[ "$visited" == "True" && "$code" == "422" ]]; then pass_case set_done_not_toggle; else fail_case set_done_not_toggle; echo "visited=$visited toggle=$code"; fi

echo "RUN second_delete_404"
curl -sS -o /dev/null -X DELETE "$BASE/stops/$tid"
code=$(curl -sS -o /tmp/body -w '%{http_code}' -X DELETE "$BASE/stops/$tid" || echo 000)
[[ "$code" == "404" ]] && pass_case second_delete_404 || { fail_case second_delete_404; echo "got $code"; }

echo "PHASE postexec"
kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true
fuser -k "${PORT}/tcp" 2>/dev/null || true

echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
