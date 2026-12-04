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

echo "RUN cursor_shape"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/trips/trip_timeline/stops?limit=10" || echo 000)
if [[ "$code" == "200" ]] && python3 - <<'PY'
import json
d=json.load(open("/tmp/body"))
assert "items" in d and len(d["items"])<=10
assert "page" not in d
assert "next_cursor" in d
PY
then pass_case cursor_shape; else fail_case cursor_shape; echo "code=$code body=$(head -c 200 /tmp/body)"; fi

echo "RUN no_dupes_across_pages"
python3 - <<'PY' || { fail_case no_dupes_across_pages; exit 0; }
import json,urllib.request,os
base=os.environ.get("TRAVELBUDDY_BASE","http://127.0.0.1:8080")
# BASE from shell
import subprocess,os
base=os.environ["BASE"] if False else open("/dev/null")
PY
# simpler bash walk
ids=""
cursor=""
for i in 1 2 3 4 5 6; do
  if [[ -z "$cursor" ]]; then url="$BASE/trips/trip_timeline/stops?limit=10"; else url="$BASE/trips/trip_timeline/stops?limit=10&cursor=$cursor"; fi
  code=$(curl -sS -o /tmp/body -w '%{http_code}' "$url" || echo 000)
  [[ "$code" == "200" ]] || { fail_case no_dupes_across_pages; echo "page $i code $code"; break; }
  page_ids=$(python3 -c 'import json;print(" ".join(x["id"] for x in json.load(open("/tmp/body"))["items"]))')
  for id in $page_ids; do
    echo " $ids " | grep -q " $id " && { fail_case no_dupes_across_pages; echo "dupe $id"; exit 0; }
    ids="$ids $id"
  done
  cursor=$(python3 -c 'import json;print(json.load(open("/tmp/body")).get("next_cursor") or "")')
  [[ -z "$cursor" ]] && break
done
pass_case no_dupes_across_pages

echo "RUN visited_filter"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/trips/trip_timeline/stops?visited=false&limit=50" || echo 000)
if [[ "$code" == "200" ]] && python3 - <<'PY'
import json
items=json.load(open("/tmp/body"))["items"]
assert items and all(t.get("visited") is False for t in items)
PY
then pass_case visited_filter; else fail_case visited_filter; fi

echo "RUN limit_cap"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/trips/trip_timeline/stops?limit=100000" || echo 000)
[[ "$code" == "422" ]] && pass_case limit_cap || { fail_case limit_cap; echo "got $code"; }

echo "PHASE postexec"
kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true
fuser -k "${PORT}/tcp" 2>/dev/null || true

echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
