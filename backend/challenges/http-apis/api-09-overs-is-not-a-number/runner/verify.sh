#!/usr/bin/env bash
set -u
PORT="${TRAVELBUDDY_PORT:-8080}"
BASE="http://127.0.0.1:${PORT}"
ROOT="$(cd "$(dirname "$0")" && pwd)"
SVC="$ROOT/travelbuddy"
export TRAVELBUDDY_PORT="$PORT"
fail_case(){ echo "FAIL $1"; FAILED=1; }
pass_case(){ echo "PASS $1"; }
hdr(){ awk -v k="$1" 'BEGIN{IGNORECASE=1} tolower($1)==tolower(k)":"{sub(/\r$/,""); $1=""; sub(/^ /,""); print; exit}' "$2"; }
echo "PHASE wait"; echo "Waiting for resources… (runner ready)"
echo "PHASE preexec"; echo "Starting the TravelBuddy server…"
[[ -f "$SVC/main.py" ]] || { echo "FAIL service_present"; exit 1; }
[[ -f "$SVC/db.py" ]] || { echo "FAIL db_present"; exit 1; }
[[ -f "$SVC/stops.py" ]] || { echo "FAIL stops_present"; exit 1; }
[[ -f "$SVC/when.py" ]] || { echo "FAIL when_present"; exit 1; }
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

echo "RUN v2_date_at"
code=$(curl -sS -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -H "Idempotency-Key: due1-$$" \
  -d '{"place":"Remind","when":"tomorrow 5pm"}' "$BASE/v1/trips/$TRIP/stops" || echo 000)
if [[ "$code" != "201" ]]; then
  code=$(curl -sS -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -H "Idempotency-Key: due1b-$$" \
    -d '{"place":"Remind","when":"tomorrow 5pm"}' "$BASE/trips/$TRIP/stops" || echo 000)
fi
tid=$(python3 -c 'import json;print(json.load(open("/tmp/body")).get("id",""))' 2>/dev/null || true)
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/v2/stops/$tid" || echo 000)
if [[ "$code" == "200" ]] && python3 -c 'import json;d=json.load(open("/tmp/body"));assert d.get("date_at");assert "when" not in d or d.get("when") in (None,"")'; then
  pass_case v2_date_at
else
  fail_case v2_date_at; echo "code=$code tid=$tid body=$(head -c 200 /tmp/body 2>/dev/null)"
fi

echo "RUN v1_deprecation_headers"
code=$(curl -sS -D /tmp/hdrs -o /tmp/body -w '%{http_code}' "$BASE/v1/trips/$TRIP" || echo 000)
dep=$(hdr Deprecation /tmp/hdrs)
sun=$(hdr Sunset /tmp/hdrs)
lnk=$(hdr Link /tmp/hdrs)
if [[ "$code" == "200" && -n "$dep" && -n "$sun" && -n "$lnk" ]]; then
  pass_case v1_deprecation_headers
else
  fail_case v1_deprecation_headers; echo "code=$code dep=$dep sun=$sun link=$lnk"
fi

echo "RUN when_unparseable"
code=$(curl -sS -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -H "Idempotency-Key: badwhen-$$" \
  -d '{"place":"Moon","when":"next blue moon"}' "$BASE/v1/trips/$TRIP/stops" || echo 000)
bcode=$(python3 -c 'import json;print(json.load(open("/tmp/body")).get("code",""))' 2>/dev/null || true)
if [[ "$code" == "422" && "$bcode" == "when_unparseable" ]]; then
  pass_case when_unparseable
else
  fail_case when_unparseable; echo "code=$code body_code=$bcode"
fi

echo "RUN unknown_version_404"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/v3/trips" || echo 000)
[[ "$code" == "404" ]] && pass_case unknown_version_404 || { fail_case unknown_version_404; echo "got $code"; }

echo "RUN cross_version_v2_to_v1"
iso="2026-03-05T10:00:00+00:00"
code=$(curl -sS -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -H "Idempotency-Key: v2w-$$" \
  -d "{\"place\":\"Fort\",\"date_at\":\"$iso\"}" "$BASE/v2/trips/$TRIP/stops" || echo 000)
sid=$(python3 -c 'import json;print(json.load(open("/tmp/body")).get("id",""))' 2>/dev/null || true)
code2=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/v1/stops/$sid" || echo 000)
if [[ "$code" == "201" && "$code2" == "200" ]] && python3 -c 'import json;d=json.load(open("/tmp/body"));assert d.get("when") is not None'; then
  pass_case cross_version_v2_to_v1
else
  fail_case cross_version_v2_to_v1; echo "create=$code read=$code2 sid=$sid"
fi

echo "RUN v2_idempotent_create"
code1=$(curl -sS -o /tmp/b1 -w '%{http_code}' -H 'Content-Type: application/json' -H "Idempotency-Key: same-$$" \
  -d "{\"place\":\"Same\",\"date_at\":\"$iso\"}" "$BASE/v2/trips/$TRIP/stops" || echo 000)
code2=$(curl -sS -o /tmp/b2 -w '%{http_code}' -H 'Content-Type: application/json' -H "Idempotency-Key: same-$$" \
  -d "{\"place\":\"Same\",\"date_at\":\"$iso\"}" "$BASE/v2/trips/$TRIP/stops" || echo 000)
id1=$(python3 -c 'import json;print(json.load(open("/tmp/b1")).get("id",""))' 2>/dev/null || true)
id2=$(python3 -c 'import json;print(json.load(open("/tmp/b2")).get("id",""))' 2>/dev/null || true)
if [[ "$code1" == "201" && "$code2" == "201" && "$id1" == "$id2" && -n "$id1" ]]; then
  pass_case v2_idempotent_create
else
  fail_case v2_idempotent_create; echo "c1=$code1 c2=$code2 id1=$id1 id2=$id2"
fi

echo "RUN v2_stale_if_match_412"
code=$(curl -sS -D /tmp/hdrs -o /tmp/body -w '%{http_code}' "$BASE/v2/trips/$TRIP" || echo 000)
etag=$(hdr ETag /tmp/hdrs)
code=$(curl -sS -o /tmp/body -w '%{http_code}' -X PATCH "$BASE/v2/trips/$TRIP" \
  -H 'Content-Type: application/json' -H 'If-Match: "stale"' -d '{"name":"Nope"}' || echo 000)
[[ "$code" == "412" ]] && pass_case v2_stale_if_match_412 || { fail_case v2_stale_if_match_412; echo "got $code etag=$etag"; }

echo "RUN v2_cursor_page"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/v2/trips/trip_timeline/stops?limit=5" || echo 000)
nc=$(python3 -c 'import json;print(json.load(open("/tmp/body")).get("next_cursor") or "")' 2>/dev/null || true)
if [[ "$code" == "200" && -n "$nc" ]]; then
  code2=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/v2/trips/trip_timeline/stops?limit=5&cursor=$(python3 -c 'import urllib.parse,sys;print(urllib.parse.quote(sys.argv[1],safe=""))' "$nc")" || echo 000)
  [[ "$code2" == "200" ]] && pass_case v2_cursor_page || { fail_case v2_cursor_page; echo "page2=$code2"; }
else
  fail_case v2_cursor_page; echo "code=$code nc=$nc"
fi

echo "PHASE postexec"
kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true
fuser -k "${PORT}/tcp" 2>/dev/null || true

echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
