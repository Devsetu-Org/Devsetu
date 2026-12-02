#!/usr/bin/env bash
# Black-box CORS checks against scorecard-service.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

PORT="$(seed_value scorecard-port)"
PORT="${PORT:-$SCORING_PORT}"
BASE="http://127.0.0.1:${PORT}"
FAN="https://watch.22yards.test"
EVIL="https://evil.test"
MATCH="m_local_t20"
hdr=/tmp/cors_hdrs

if ! in_box "curl -sf $BASE/health" >/dev/null 2>&1; then
  fail "scorecard-service is not healthy on :$PORT — run ~/22yards/bin/restart-scorecard"
fi
ok "service healthy"

code="$(in_box "curl -sS -D $hdr -o /dev/null -w '%{http_code}' -X OPTIONS -H 'Origin: $FAN' -H 'Access-Control-Request-Method: GET' -H 'Access-Control-Request-Headers: content-type' $BASE/scorecard/$MATCH")"
acao="$(in_box "awk 'tolower(\$1)==\"access-control-allow-origin:\"{print \$2}' $hdr | tr -d '\\r' | head -n1")"
acac="$(in_box "awk 'tolower(\$1)==\"access-control-allow-credentials:\"{print \$2}' $hdr | tr -d '\\r' | head -n1")"
[[ "$code" == "204" || "$code" == "200" ]] || fail "preflight should be 204/200; got $code"
[[ "$acao" == "$FAN" ]] || fail "preflight ACAO must be exact fan origin; got $acao"
[[ "${acac,,}" == "true" ]] || fail "preflight must Allow-Credentials: true"
ok "fan preflight"

code="$(in_box "curl -sS -D $hdr -o /tmp/api_body -w '%{http_code}' -H 'Origin: $FAN' $BASE/scorecard/$MATCH")"
acao="$(in_box "awk 'tolower(\$1)==\"access-control-allow-origin:\"{print \$2}' $hdr | tr -d '\\r' | head -n1")"
acac="$(in_box "awk 'tolower(\$1)==\"access-control-allow-credentials:\"{print \$2}' $hdr | tr -d '\\r' | head -n1")"
[[ "$code" == "200" && "$acao" == "$FAN" && "${acac,,}" == "true" ]] || fail "credentialed GET from fan origin failed ($code $acao $acac)"
ok "credentialed GET from fan origin"

in_box "curl -sS -D $hdr -o /tmp/api_body -w '%{http_code}' -H 'Origin: $EVIL' $BASE/scorecard/$MATCH" >/dev/null
acao="$(in_box "awk 'tolower(\$1)==\"access-control-allow-origin:\"{print \$2}' $hdr | tr -d '\\r' | head -n1")"
[[ "$acao" != "$EVIL" && "$acao" != "*" ]] || fail "evil origin must not get permissive ACAO (got $acao)"
ok "evil origin denied"

in_box "curl -sS -D $hdr -o /dev/null -X OPTIONS -H 'Origin: $FAN' -H 'Access-Control-Request-Method: GET' $BASE/scorecard/$MATCH" >/dev/null
acao="$(in_box "awk 'tolower(\$1)==\"access-control-allow-origin:\"{print \$2}' $hdr | tr -d '\\r' | head -n1")"
acac="$(in_box "awk 'tolower(\$1)==\"access-control-allow-credentials:\"{print \$2}' $hdr | tr -d '\\r' | head -n1")"
if [[ "$acao" == "*" && "${acac,,}" == "true" ]]; then
  fail "wildcard ACAO with credentials must not pass"
fi
ok "no wildcard + credentials"

pass "CORS is safe for the fan site"
