#!/usr/bin/env bash
set -u
PORT="${SCORING_PORT:-8080}"
MATCH_ID="${MATCH_ID:-m_local_t20}"
BASE="http://127.0.0.1:${PORT}"
ROOT="$(cd "$(dirname "$0")" && pwd)"
SVC="$ROOT/scoring-service"
export SCORING_PORT="$PORT"
export STORE_PATH="${STORE_PATH:-$SVC/data/store.json}"

fail_case(){ echo "FAIL $1"; FAILED=1; }
pass_case(){ echo "PASS $1"; }

echo "PHASE wait"; echo "Waiting for resources… (runner ready)"
echo "PHASE preexec"; echo "Starting scoring-service…"
[[ -f "$SVC/main.py" || -f "$SVC/main.go" ]] || { echo "FAIL service_present"; exit 1; }

fuser -k "${PORT}/tcp" 2>/dev/null || true; sleep 0.2
LANG="$(tr -d '[:space:]' < "$ROOT/LANGUAGE" 2>/dev/null || true)"
[[ -z "$LANG" ]] && { [[ -f "$SVC/main.go" && ! -f "$SVC/main.py" ]] && LANG=go || LANG=python; }
cd "$SVC"
if [[ "$LANG" == go ]] && command -v go >/dev/null; then
  nohup go run . >"$ROOT/svc.out" 2>&1 &
else
  nohup python3 main.py >"$ROOT/svc.out" 2>&1 &
fi
echo $! >"$ROOT/svc.pid"
ok=0; for _ in $(seq 1 40); do curl -sf "$BASE/health" >/dev/null && ok=1 && break; sleep 0.25; done
[[ "$ok" == 1 ]] || { echo "FAIL service_health"; tail -n 40 "$ROOT/svc.out"; exit 1; }
echo "PASS service_health"
echo "PHASE exec"; FAILED=0

echo "RUN get_known_match_200"
code=$(curl -sS -o /tmp/mbody -w '%{http_code}' "$BASE/matches/${MATCH_ID}" || echo 000)
if [[ "$code" == "200" ]] && grep -q "$MATCH_ID" /tmp/mbody; then
  pass_case get_known_match_200
else
  fail_case get_known_match_200
  echo "code=$code body=$(head -c 200 /tmp/mbody)"
fi

echo "RUN get_unknown_match_404"
code=$(curl -sS -o /tmp/mbody -w '%{http_code}' "$BASE/matches/m_missing" || echo 000)
[[ "$code" == "404" ]] && pass_case get_unknown_match_404 || { fail_case get_unknown_match_404; echo "got $code"; }

echo "RUN wrong_method_405"
code=$(curl -sS -o /tmp/mbody -w '%{http_code}' -X POST "$BASE/matches/${MATCH_ID}" || echo 000)
[[ "$code" == "405" ]] && pass_case wrong_method_405 || { fail_case wrong_method_405; echo "got $code"; }

echo "RUN unknown_path_404"
code=$(curl -sS -o /tmp/mbody -w '%{http_code}' "$BASE/nope" || echo 000)
[[ "$code" == "404" ]] && pass_case unknown_path_404 || { fail_case unknown_path_404; echo "got $code"; }

echo "PHASE postexec"
kill $(cat "$ROOT/svc.pid") 2>/dev/null || true
fuser -k "${PORT}/tcp" 2>/dev/null || true
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
