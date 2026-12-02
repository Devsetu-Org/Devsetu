#!/usr/bin/env bash
# Black-box header contract against match-service.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

PORT="$(seed_value match-port)"
PORT="${PORT:-$SCORING_PORT}"
BASE="http://127.0.0.1:${PORT}"
LAB_LANGUAGE="$(seed_value language)"
LAB_LANGUAGE="${LAB_LANGUAGE:-python}"

if ! in_box "curl -sf $BASE/health" >/dev/null 2>&1; then
  fail "match-service is not healthy on :$PORT — run ~/22yards/bin/restart-match"
fi
ok "service healthy"

hdr_file=/tmp/api_hdrs
body_file=/tmp/api_body

code="$(in_box "curl -sS -D $hdr_file -o $body_file -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{\"home\":\"Alpha\",\"away\":\"Beta\"}' $BASE/matches")"
loc="$(in_box "awk 'tolower(\$1)==\"location:\"{print \$2}' $hdr_file | tr -d '\\r' | head -n1")"
new_id="$(in_box "python3 -c 'import json; print(json.load(open(\"$body_file\")).get(\"id\",\"\"))'" 2>/dev/null || true)"
if [[ "$code" == "201" && -n "$loc" && -n "$new_id" && "$loc" == "/matches/$new_id" ]]; then
  ok "create → 201 + Location"
else
  fail "POST /matches should return 201 with Location: /matches/{id}; got HTTP $code Location=$loc"
fi

code="$(in_box "curl -sS -D $hdr_file -o $body_file -w '%{http_code}' -H 'Accept: application/json' $BASE/matches/m_seed_chennai")"
ctype="$(in_box "awk 'tolower(\$1)==\"content-type:\"{print \$2}' $hdr_file | tr -d '\\r' | head -n1 | cut -d';' -f1")"
[[ "$code" == "200" && "$ctype" == "application/json" ]] || fail "GET JSON should be application/json; got $code $ctype"
ok "GET Content-Type application/json"

code="$(in_box "curl -sS -o $body_file -w '%{http_code}' -H 'Accept: application/xml' $BASE/matches/m_seed_chennai")"
[[ "$code" == "406" ]] || fail "Accept: application/xml should return 406; got $code"
ok "unsatisfiable Accept → 406"

code="$(in_box "curl -sS -o $body_file -w '%{http_code}' -X POST -H 'Content-Type: text/plain' -d '{\"home\":\"X\",\"away\":\"Y\"}' $BASE/matches")"
[[ "$code" == "415" ]] || fail "text/plain create should return 415; got $code"
ok "wrong Content-Type → 415"

code="$(in_box "curl -sS -D $hdr_file -o $body_file -w '%{http_code}' $BASE/matches/m_does_not_exist")"
ctype="$(in_box "awk 'tolower(\$1)==\"content-type:\"{print \$2}' $hdr_file | tr -d '\\r' | head -n1 | cut -d';' -f1")"
[[ "$code" == "404" && "$ctype" == "application/json" ]] || fail "404 errors must be application/json; got $code $ctype"
ok "error responses are JSON"

pass "headers tell the truth"
