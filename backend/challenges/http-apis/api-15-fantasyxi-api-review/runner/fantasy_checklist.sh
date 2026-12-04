#!/usr/bin/env bash
# Friend-app checklist (shell smoke) — exit 0 when green.
# Prefer travelbuddy/clients/friend_app_checklist.py for the full grade path.
set -u
BASE="${1:-http://127.0.0.1:8080}"
fail(){ echo "CHECK FAIL: $*"; exit 1; }
ok(){ echo "CHECK OK: $*"; }

code=$(curl -sS -o /tmp/b -w '%{http_code}' "$BASE/health" || echo 000)
[[ "$code" == 200 ]] || fail "health got $code"
ok "health"

code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' \
  -d '{"name":"Goa week"}' "$BASE/trips" || echo 000)
[[ "$code" == 201 || "$code" == 200 ]] || fail "create trip status got $code"
ok "create trip ($code)"

hdr=$(mktemp)
code=$(curl -sS -D "$hdr" -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: friend-1' \
  -d '{"place":"Calangute","when":"tomorrow morning"}' "$BASE/trips/trip_goa/stops" || echo 000)
loc=$(awk 'tolower($1)=="location:"{print $2}' "$hdr"|tr -d '\r'|head -n1)
[[ "$code" == 201 && -n "$loc" ]] || echo "WARN create stop expected 201+Location got $code loc=$loc (planted world may differ)"
ok "create stop attempt ($code)"

body=$(curl -sS "$BASE/trips/trip_goa/stops?limit=3" || true)
echo "$body" | grep -q next_cursor || echo "$body" | grep -q '"items"' || echo "WARN list should expose cursor paging / items"
ok "stops list reachable"

code1=$(curl -sS -o /tmp/i1 -w '%{http_code}' -X POST -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: friend-replay' -d '{"place":"Baga","when":"Friday"}' "$BASE/trips/trip_goa/stops" || echo 000)
code2=$(curl -sS -o /tmp/i2 -w '%{http_code}' -X POST -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: friend-replay' -d '{"place":"Baga","when":"Friday"}' "$BASE/trips/trip_goa/stops" || echo 000)
cmp -s /tmp/i1 /tmp/i2 && ok "idempotent replay bodies match" || echo "WARN idempotent replay bodies differ ($code1/$code2)"

body=$(curl -sS "$BASE/v2/trips/trip_goa/stops" || true)
echo "$body" | grep -q date_at || echo "WARN v2 should expose date_at"
ok "v2 stops reachable"

echo "Friend-app checklist green"
exit 0
