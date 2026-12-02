#!/usr/bin/env bash
# FantasyXI partner checklist — exit 0 when green.
set -u
BASE="${1:-http://127.0.0.1:8080}"
fail(){ echo "CHECK FAIL: $*"; exit 1; }
ok(){ echo "CHECK OK: $*"; }

code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{"runs":4}' "$BASE/matches/m_seed/balls" || echo 000)
[[ "$code" == 201 || "$code" == 200 ]] || fail "valid ball status got $code"
# Prefer 201; allow 200 only if not used for failures — failures checked below
ok "valid ball accepted ($code)"

code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{"runs":1}' "$BASE/matches/m_missing/balls" || echo 000)
[[ "$code" == 404 ]] || fail "unknown match should be 404 got $code"
ok "unknown match 404"

code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{"runs":99}' "$BASE/matches/m_seed/balls" || echo 000)
[[ "$code" == 422 || "$code" == 400 ]] || fail "bad runs should be 422/400 got $code"
ct=$(file -b --mime-type /tmp/b 2>/dev/null || true)
grep -q 'application/problem+json\|"code"' /tmp/b || fail "domain errors should be problem details-ish (code field or problem+json)"
ok "validation error shape"

hdr=$(mktemp)
code=$(curl -sS -D "$hdr" -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' \
  -d '{"venue":"MAC","scheduled_at":"2026-12-22T10:00:00Z","home_team_id":"t_a","away_team_id":"t_b"}' \
  "$BASE/leagues/league_chennai_corp/matches" || echo 000)
loc=$(awk 'tolower($1)=="location:"{print $2}' "$hdr"|tr -d '\r'|head -n1)
[[ "$code" == 201 && -n "$loc" ]] || fail "create should be 201+Location got $code loc=$loc"
ok "create 201 location"

# cursor paging
body=$(curl -sS "$BASE/leagues/league_chennai_corp/matches?limit=3")
echo "$body" | grep -q next_cursor || echo "$body" | grep -q '"cursor"' || fail "list should expose cursor pagination (next_cursor)"
ok "cursor pagination present"

# idempotency
code1=$(curl -sS -o /tmp/i1 -w '%{http_code}' -X POST -H 'Content-Type: application/json' -H 'Idempotency-Key: fx-1' -d '{"runs":4}' "$BASE/matches/m_seed/balls")
code2=$(curl -sS -o /tmp/i2 -w '%{http_code}' -X POST -H 'Content-Type: application/json' -H 'Idempotency-Key: fx-1' -d '{"runs":4}' "$BASE/matches/m_seed/balls")
cmp -s /tmp/i1 /tmp/i2 || fail "idempotent replay bodies differ"
ok "idempotent replay"

# etag
hdr=$(mktemp)
curl -sS -D "$hdr" -o /tmp/m "$BASE/matches/m_seed" >/dev/null
etag=$(awk 'tolower($1)=="etag:"{sub(/^[^:]*:[[:space:]]*/,""); gsub(/[\r"]/,""); print; exit}' "$hdr")
[[ -n "$etag" ]] || fail "GET match missing ETag"
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X PATCH -H 'Content-Type: application/json' -H "If-Match: stale" -d '{"venue":"Nope"}' "$BASE/matches/m_seed")
[[ "$code" == 412 ]] || fail "stale If-Match should 412 got $code"
ok "etag / if-match"

# v2 balls_bowled
body=$(curl -sS "$BASE/v2/scorecard/m_seed")
echo "$body" | grep -q '"balls_bowled"[[:space:]]*:[[:space:]]*87' || fail "v2 should expose balls_bowled 87, got $body"
ok "v2 balls_bowled"

echo "FantasyXI checklist green"
exit 0
