#!/usr/bin/env bash
set -u
PORT="${SCORING_PORT:-8080}"
UP_PORT=8081
BASE="http://127.0.0.1:${PORT}"
UP="http://127.0.0.1:${UP_PORT}"
ROOT="$(cd "$(dirname "$0")" && pwd)"
MATCH="$ROOT/match-service"
CARD="$ROOT/scorecard-service"
export STORE_PATH="${STORE_PATH:-$MATCH/data/store.json}"
fail_case(){ echo "FAIL $1"; FAILED=1; }
pass_case(){ echo "PASS $1"; }
echo "PHASE wait"; echo "Waiting for resources… (runner ready)"
echo "PHASE preexec"; echo "Starting match-service + scorecard-service…"
[[ -d "$MATCH" && -d "$CARD" ]] || { echo "FAIL service_present"; exit 1; }
fuser -k "${PORT}/tcp" 2>/dev/null || true
fuser -k "${UP_PORT}/tcp" 2>/dev/null || true
sleep 0.2
LANG="$(tr -d '[:space:]' < "$ROOT/LANGUAGE" 2>/dev/null || true)"
if [[ -z "$LANG" ]]; then
  if [[ -f "$CARD/main.go" && ! -f "$CARD/main.py" ]]; then LANG=go; else LANG=python; fi
fi
start_one() {
  local dir=$1 port=$2 log=$3
  (
    cd "$dir"
    if [[ "$LANG" == go ]] && command -v go >/dev/null 2>&1; then
      if [[ "$dir" == "$MATCH" ]]; then
        nohup env MATCH_PORT="$port" STORE_PATH="$STORE_PATH" go run . >"$log" 2>&1 &
      else
        nohup env SCORECARD_PORT="$port" SCORING_PORT="$port" MATCH_UPSTREAM="$UP" go run . >"$log" 2>&1 &
      fi
    else
      if [[ "$dir" == "$MATCH" ]]; then
        nohup env MATCH_PORT="$port" STORE_PATH="$STORE_PATH" python3 main.py >"$log" 2>&1 &
      else
        nohup env SCORECARD_PORT="$port" SCORING_PORT="$port" MATCH_UPSTREAM="$UP" python3 main.py >"$log" 2>&1 &
      fi
    fi
    echo $!
  )
}
MPID=$(start_one "$MATCH" "$UP_PORT" "$ROOT/match.out")
CPID=$(start_one "$CARD" "$PORT" "$ROOT/card.out")
echo "$MPID" >"$ROOT/match.pid"
echo "$CPID" >"$ROOT/card.pid"
ok=0
for _ in $(seq 1 60); do
  if curl -sf "$UP/health" >/dev/null && curl -sf "$BASE/health" >/dev/null; then ok=1; break; fi
  sleep 0.25
done
[[ "$ok" == 1 ]] || { echo "FAIL service_health"; tail -n 40 "$ROOT/match.out" "$ROOT/card.out"; exit 1; }
echo "PASS service_health"
echo "PHASE exec"
FAILED=0

echo "RUN happy_xi"
code=$(curl -sS -o /tmp/b -w '%{http_code}' "$BASE/fan/matches/m_local_t20/xi" || echo 000)
[[ "$code" == 200 ]] && grep -q 'A. Sharma' /tmp/b && pass_case happy_xi || fail_case happy_xi

echo "RUN slow_fails_fast"
start=$(date +%s%3N)
code=$(curl -sS -o /tmp/b -w '%{http_code}' --max-time 3 -H 'X-Chaos: slow' "$BASE/fan/matches/m_local_t20/xi" || echo 000)
end=$(date +%s%3N)
elapsed=$((end-start))
# Must not hang ~2000ms upstream; budget roughly < 1200ms wall or non-200 within budget
if [[ "$elapsed" -lt 1500 && "$code" != 200 ]]; then pass_case slow_fails_fast
elif [[ "$elapsed" -lt 1500 && "$code" =~ ^50 ]]; then pass_case slow_fails_fast
else fail_case slow_fails_fast; echo "elapsed=${elapsed}ms code=$code"; fi

echo "RUN not_found_no_retry_storm"
# Upstream not_found should surface quickly as 404; scorecard must not loop forever
code=$(curl -sS -o /tmp/b -w '%{http_code}' --max-time 2 -H 'X-Chaos: not_found' "$BASE/fan/matches/m_local_t20/xi" || echo 000)
[[ "$code" == 404 ]] && pass_case not_found_no_retry_storm || fail_case not_found_no_retry_storm

echo "RUN unavailable_then_ok"
code=$(curl -sS -o /tmp/b -w '%{http_code}' --max-time 3 -H 'X-Chaos: unavailable_then_ok' "$BASE/fan/matches/m_local_t20/xi" || echo 000)
[[ "$code" == 200 ]] && grep -q Chennai /tmp/b && pass_case unavailable_then_ok || fail_case unavailable_then_ok

echo "PHASE postexec"
kill "$MPID" "$CPID" 2>/dev/null || true
fuser -k "${PORT}/tcp" 2>/dev/null || true
fuser -k "${UP_PORT}/tcp" 2>/dev/null || true
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
