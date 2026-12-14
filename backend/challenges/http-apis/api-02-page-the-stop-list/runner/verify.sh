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
[[ "$ok" == 1 ]] || { echo "FAIL service_health"; tail -n 40 "$ROOT/svc.out" 2>/dev/null || true; exit 1; }
echo "PASS service_health"
echo "PHASE exec"; FAILED=0

echo "RUN page_shape"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/cities/city_goa/places?page=1&limit=10" || echo 000)
if [[ "$code" == "200" ]] && python3 - <<'PY'
import json
d=json.load(open("/tmp/body"))
assert "items" in d and len(d["items"])==10
assert d.get("page")==1 and d.get("limit")==10
assert "next_cursor" not in d
assert "cursor" not in d
PY
then pass_case page_shape; else fail_case page_shape; echo "code=$code body=$(head -c 200 /tmp/body)"; fi

echo "RUN pages_cover_list"
expected=$(python3 -c 'print(" ".join(f"place_goa_{i:02d}" for i in range(1, 46)))')
# Newest first: place_goa_45 … place_goa_01
ids=""
walk_ok=1
for page in 1 2 3 4 5; do
  code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/cities/city_goa/places?page=$page&limit=10" || echo 000)
  [[ "$code" == "200" ]] || { walk_ok=0; echo "page $page code $code"; break; }
  page_ids=$(python3 -c 'import json;print(" ".join(x["id"] for x in json.load(open("/tmp/body"))["items"]))')
  for id in $page_ids; do
    if echo " $ids " | grep -q " $id "; then walk_ok=0; echo "dupe $id"; break 2; fi
    ids="$ids $id"
  done
done
if [[ "$walk_ok" == 1 ]]; then
  for id in $expected; do
    echo " $ids " | grep -q " $id " || { walk_ok=0; echo "missing $id"; break; }
  done
  # page 5 should have the remaining 5 (45 total / 10)
  n=$(python3 -c 'import json;print(len(json.load(open("/tmp/body"))["items"]))')
  [[ "$n" == "5" ]] || { walk_ok=0; echo "last page size $n"; }
fi
[[ "$walk_ok" == 1 ]] && pass_case pages_cover_list || fail_case pages_cover_list

echo "RUN defaults"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/cities/city_goa/places" || echo 000)
if [[ "$code" == "200" ]] && python3 - <<'PY'
import json
d=json.load(open("/tmp/body"))
assert d.get("page")==1 and d.get("limit")==20
assert len(d["items"])==20
PY
then pass_case defaults; else fail_case defaults; fi

echo "RUN limit_cap"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/cities/city_goa/places?limit=100000" || echo 000)
[[ "$code" == "422" ]] && pass_case limit_cap || { fail_case limit_cap; echo "got $code"; }

echo "RUN bad_page"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/cities/city_goa/places?page=0&limit=10" || echo 000)
[[ "$code" == "422" ]] && pass_case bad_page || { fail_case bad_page; echo "got $code"; }

echo "PHASE postexec"
kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true
fuser -k "${PORT}/tcp" 2>/dev/null || true

echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
