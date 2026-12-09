#!/usr/bin/env bash
# api-01 probe suite for the code-lab runner. Emits RUN/PASS/FAIL lines for the UI.
set -u
PORT="${SCORING_PORT:-8080}"
MATCH_ID="${MATCH_ID:-m_local_t20}"
BASE="http://127.0.0.1:${PORT}"
ROOT="$(cd "$(dirname "$0")" && pwd)"
SVC="$ROOT/scoring-service"
export SCORING_PORT="$PORT"
export STORE_PATH="${STORE_PATH:-$SVC/data/store.json}"

fail_case() {
  echo "FAIL $1"
  FAILED=1
}
pass_case() {
  echo "PASS $1"
}

echo "PHASE wait"
echo "Waiting for resources… (runner ready)"
echo "PHASE preexec"
echo "Starting scoring-service…"

if [[ ! -f "$SVC/main.py" && ! -f "$SVC/main.go" ]]; then
  echo "FAIL service_present"
  echo "scoring-service starter missing"
  exit 1
fi

# Reset store balls for a clean suite.
if command -v python3 >/dev/null 2>&1 && [[ -f "$STORE_PATH" ]]; then
  python3 - <<PY
import json, pathlib
p = pathlib.Path("$STORE_PATH")
d = json.loads(p.read_text())
for m in d.get("matches", {}).values():
    m["balls"] = []
p.write_text(json.dumps(d, indent=2) + "\n")
PY
fi

fuser -k "${PORT}/tcp" 2>/dev/null || true
sleep 0.2

LANG_FILE="$ROOT/LANGUAGE"
LANG="$(tr -d '[:space:]' < "$LANG_FILE" 2>/dev/null || true)"
if [[ -z "$LANG" ]]; then
  if [[ -f "$SVC/main.go" && ! -f "$SVC/main.py" ]]; then
    LANG=go
  else
    LANG=python
  fi
fi
cd "$SVC"
if [[ "$LANG" == "go" ]] && command -v go >/dev/null 2>&1; then
  nohup go run . >"$ROOT/scoring-service.out" 2>&1 &
else
  nohup python3 main.py >"$ROOT/scoring-service.out" 2>&1 &
fi
echo $! >"$ROOT/scoring.pid"

ok=0
for _ in $(seq 1 40); do
  if curl -sf "$BASE/health" >/dev/null 2>&1; then ok=1; break; fi
  sleep 0.25
done
if [[ "$ok" != 1 ]]; then
  echo "FAIL service_health"
  echo "scoring-service did not become healthy"
  tail -n 40 "$ROOT/scoring-service.out" 2>/dev/null || true
  exit 1
fi
echo "PASS service_health"

echo "PHASE exec"
FAILED=0

post_code() {
  local body=$1
  curl -sS -o /tmp/api_body -w '%{http_code}' -X POST \
    -H 'Content-Type: application/json' \
    -d "$body" \
    "$BASE/matches/${MATCH_ID}/balls" 2>/dev/null || echo "000"
}

echo "RUN success_status"
code="$(post_code '{"runs":4}')"
if [[ "$code" == "201" || "$code" == "200" ]]; then
  pass_case success_status
else
  fail_case success_status
  echo "expected 201 (or 200), got $code"
fi

echo "RUN ball_persisted"
balls="$(curl -sS "$BASE/matches/${MATCH_ID}/balls" 2>/dev/null || true)"
if echo "$balls" | grep -q '"runs": *4'; then
  pass_case ball_persisted
else
  fail_case ball_persisted
fi

echo "RUN unknown_match_404"
code="$(curl -sS -o /tmp/api_body -w '%{http_code}' -X POST \
  -H 'Content-Type: application/json' \
  -d '{"runs":1}' \
  "$BASE/matches/m_does_not_exist/balls" 2>/dev/null || echo "000")"
if [[ "$code" == "404" ]]; then
  pass_case unknown_match_404
else
  fail_case unknown_match_404
  echo "expected 404, got $code"
fi

echo "RUN invalid_runs_422"
code="$(post_code '{"runs":99}')"
if [[ "$code" == "422" || "$code" == "400" ]]; then
  pass_case invalid_runs_422
else
  fail_case invalid_runs_422
  echo "expected 422 (or 400), got $code"
fi

echo "RUN injected_5xx"
code="$(post_code '{"runs":1,"note":"__inject_server_error__"}')"
if [[ "$code" =~ ^5 ]]; then
  pass_case injected_5xx
else
  fail_case injected_5xx
  echo "expected 5xx, got $code"
fi

echo "PHASE postexec"
if [[ -f "$ROOT/scoring.pid" ]]; then
  kill "$(cat "$ROOT/scoring.pid")" 2>/dev/null || true
fi
fuser -k "${PORT}/tcp" 2>/dev/null || true

echo "PHASE check"
if [[ "$FAILED" -ne 0 ]]; then
  echo "Run failed."
  exit 1
fi
echo "Run succeeded."
exit 0
