#!/usr/bin/env bash
# api-03 CORS probe — fan origin with credentials; deny evil + wildcard combo.
set -u
PORT="${SCORECARD_PORT:-${SCORING_PORT:-8080}}"
BASE="http://127.0.0.1:${PORT}"
ROOT="$(cd "$(dirname "$0")" && pwd)"
SVC="$ROOT/scorecard-service"
FAN="https://watch.22yards.test"
EVIL="https://evil.test"
MATCH="m_local_t20"
export SCORECARD_PORT="$PORT"

fail_case() { echo "FAIL $1"; FAILED=1; }
pass_case() { echo "PASS $1"; }

header_val() {
  local file=$1 name=$2
  awk -v n="$(echo "$name" | tr '[:upper:]' '[:lower:]')" '
    BEGIN{FS=":"}
    tolower($1)==n {
      sub(/^[^:]*:[[:space:]]*/,"");
      gsub(/\r/,"");
      print;
      exit
    }' "$file"
}

echo "PHASE wait"
echo "Waiting for resources… (runner ready)"
echo "PHASE preexec"
echo "Starting scorecard-service…"

if [[ ! -f "$SVC/main.py" && ! -f "$SVC/main.go" ]]; then
  echo "FAIL service_present"
  exit 1
fi

fuser -k "${PORT}/tcp" 2>/dev/null || true
sleep 0.2

LANG_FILE="$ROOT/LANGUAGE"
LANG="$(tr -d '[:space:]' < "$LANG_FILE" 2>/dev/null || true)"
if [[ -z "$LANG" ]]; then
  if [[ -f "$SVC/main.go" && ! -f "$SVC/main.py" ]]; then LANG=go; else LANG=python; fi
fi
cd "$SVC"
if [[ "$LANG" == "go" ]] && command -v go >/dev/null 2>&1; then
  nohup go run . >"$ROOT/scorecard-service.out" 2>&1 &
else
  nohup python3 main.py >"$ROOT/scorecard-service.out" 2>&1 &
fi
echo $! >"$ROOT/scorecard.pid"

ok=0
for _ in $(seq 1 40); do
  if curl -sf "$BASE/health" >/dev/null 2>&1; then ok=1; break; fi
  sleep 0.25
done
if [[ "$ok" != 1 ]]; then
  echo "FAIL service_health"
  tail -n 40 "$ROOT/scorecard-service.out" 2>/dev/null || true
  exit 1
fi
echo "PASS service_health"

echo "PHASE exec"
FAILED=0

echo "RUN preflight_fan"
hdrs="$(mktemp)"
code="$(curl -sS -D "$hdrs" -o /dev/null -w '%{http_code}' -X OPTIONS \
  -H "Origin: $FAN" \
  -H "Access-Control-Request-Method: GET" \
  -H "Access-Control-Request-Headers: content-type" \
  "$BASE/scorecard/$MATCH" 2>/dev/null || echo "000")"
acao="$(header_val "$hdrs" "Access-Control-Allow-Origin")"
acac="$(header_val "$hdrs" "Access-Control-Allow-Credentials")"
acam="$(header_val "$hdrs" "Access-Control-Allow-Methods")"
ach="$(header_val "$hdrs" "Access-Control-Allow-Headers")"
if [[ "$code" == "204" || "$code" == "200" ]] \
  && [[ "$acao" == "$FAN" ]] \
  && [[ "${acac,,}" == "true" ]] \
  && echo "$acam" | grep -qi 'GET' \
  && echo "$ach" | grep -qi 'content-type'; then
  pass_case preflight_fan
else
  fail_case preflight_fan
  echo "expected fan preflight ACAO=$FAN ACC=true; got code=$code acao=$acao acac=$acac acam=$acam ach=$ach"
fi

echo "RUN credentialed_get_fan"
hdrs="$(mktemp)"
code="$(curl -sS -D "$hdrs" -o /tmp/api_body -w '%{http_code}' \
  -H "Origin: $FAN" \
  -H "Cookie: session=demo" \
  "$BASE/scorecard/$MATCH" 2>/dev/null || echo "000")"
acao="$(header_val "$hdrs" "Access-Control-Allow-Origin")"
acac="$(header_val "$hdrs" "Access-Control-Allow-Credentials")"
if [[ "$code" == "200" && "$acao" == "$FAN" && "${acac,,}" == "true" ]]; then
  pass_case credentialed_get_fan
else
  fail_case credentialed_get_fan
  echo "expected 200 with ACAO=$FAN ACC=true; got code=$code acao=$acao acac=$acac"
fi

echo "RUN evil_origin_denied"
hdrs="$(mktemp)"
code="$(curl -sS -D "$hdrs" -o /tmp/api_body -w '%{http_code}' \
  -H "Origin: $EVIL" \
  "$BASE/scorecard/$MATCH" 2>/dev/null || echo "000")"
acao="$(header_val "$hdrs" "Access-Control-Allow-Origin")"
if [[ "$acao" != "$EVIL" && "$acao" != "*" ]]; then
  pass_case evil_origin_denied
else
  fail_case evil_origin_denied
  echo "evil origin must not receive permissive ACAO; got acao=$acao code=$code"
fi

echo "RUN no_wildcard_with_credentials"
hdrs="$(mktemp)"
curl -sS -D "$hdrs" -o /dev/null -X OPTIONS \
  -H "Origin: $FAN" \
  -H "Access-Control-Request-Method: GET" \
  "$BASE/scorecard/$MATCH" >/dev/null 2>&1 || true
acao="$(header_val "$hdrs" "Access-Control-Allow-Origin")"
acac="$(header_val "$hdrs" "Access-Control-Allow-Credentials")"
if [[ "$acao" == "*" && "${acac,,}" == "true" ]]; then
  fail_case no_wildcard_with_credentials
  echo "Access-Control-Allow-Origin: * with Allow-Credentials: true must not pass"
else
  pass_case no_wildcard_with_credentials
fi

echo "PHASE postexec"
if [[ -f "$ROOT/scorecard.pid" ]]; then kill "$(cat "$ROOT/scorecard.pid")" 2>/dev/null || true; fi
fuser -k "${PORT}/tcp" 2>/dev/null || true

echo "PHASE check"
if [[ "$FAILED" -ne 0 ]]; then
  echo "Run failed."
  exit 1
fi
echo "Run succeeded."
exit 0
