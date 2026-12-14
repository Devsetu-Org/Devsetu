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
[[ -f "$SVC/places.py" ]] || { echo "FAIL places_present"; exit 1; }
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
    echo "Hint: travelbuddy/main.py still imports store, but this lab uses db.py. Reset the workspace (or restore the planted main.py), then Submit again."
  fi
  exit 1
fi
echo "PASS service_health"
echo "PHASE exec"; FAILED=0

echo "RUN cursor_shape"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/cities/city_goa/places?limit=10" || echo 000)
if [[ "$code" == "200" ]] && python3 - <<'PY'
import json
d=json.load(open("/tmp/body"))
assert "items" in d and len(d["items"])<=10
assert "page" not in d
assert "next_cursor" in d
PY
then pass_case cursor_shape; else fail_case cursor_shape; echo "code=$code body=$(head -c 200 /tmp/body)"; fi

echo "RUN no_dupes_across_pages"
expected=$(python3 -c 'print(" ".join(f"place_goa_{i:02d}" for i in range(1, 46)))')
ids=""
cursor=""
deleted=""
walk_ok=1
for i in 1 2 3 4 5 6 7; do
  if [[ -z "$cursor" ]]; then url="$BASE/cities/city_goa/places?limit=10"; else url="$BASE/cities/city_goa/places?limit=10&cursor=$cursor"; fi
  code=$(curl -sS -o /tmp/body -w '%{http_code}' "$url" || echo 000)
  [[ "$code" == "200" ]] || { walk_ok=0; echo "page $i code $code"; break; }
  page_ids=$(python3 -c 'import json;print(" ".join(x["id"] for x in json.load(open("/tmp/body"))["items"]))')
  for id in $page_ids; do
    if echo " $ids " | grep -q " $id "; then walk_ok=0; echo "dupe $id"; break 2; fi
    ids="$ids $id"
  done
  cursor=$(python3 -c 'import json;print(json.load(open("/tmp/body")).get("next_cursor") or "")')
  # Mid-walk creates/deletes: add after page 1, delete a seen place after page 3.
  if [[ "$i" == 1 ]]; then
    curl -sS -o /dev/null -X POST -H 'Content-Type: application/json' -d '{"name":"Vagator New"}' "$BASE/cities/city_goa/places"
    first_seen=$(echo $page_ids | awk '{print $1}')
  fi
  if [[ "$i" == 3 ]]; then
    deleted="$first_seen"
    curl -sS -o /dev/null -X DELETE "$BASE/places/$deleted"
  fi
  [[ -z "$cursor" ]] && break
done
if [[ "$walk_ok" == 1 ]]; then
  for id in $expected; do
    [[ "$id" == "$deleted" ]] && continue
    echo " $ids " | grep -q " $id " || { walk_ok=0; echo "skipped $id"; break; }
  done
fi
[[ "$walk_ok" == 1 ]] && pass_case no_dupes_across_pages || fail_case no_dupes_across_pages

echo "RUN bad_cursor"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/cities/city_goa/places?cursor=not-a-real-cursor&limit=10" || echo 000)
[[ "$code" == "400" ]] && pass_case bad_cursor || { fail_case bad_cursor; echo "got $code"; }

echo "RUN limit_cap"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/cities/city_goa/places?limit=100000" || echo 000)
[[ "$code" == "422" ]] && pass_case limit_cap || { fail_case limit_cap; echo "got $code"; }

echo "PHASE postexec"
kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true
fuser -k "${PORT}/tcp" 2>/dev/null || true

echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
