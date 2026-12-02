#!/usr/bin/env bash
set -u
PORT="${SCORING_PORT:-8080}"
BASE="http://127.0.0.1:${PORT}"
ROOT="$(cd "$(dirname "$0")" && pwd)"
SVC="$ROOT/match-service"
export SCORING_PORT="$PORT"
export STORE_PATH="${STORE_PATH:-$SVC/data/store.json}"
fail_case(){ echo "FAIL $1"; FAILED=1; }
pass_case(){ echo "PASS $1"; }
echo "PHASE wait"; echo "Waiting for resources… (runner ready)"
echo "PHASE preexec"; echo "Starting match-service…"
[[ -f "$SVC/main.py" || -f "$SVC/main.go" ]] || { echo "FAIL service_present"; exit 1; }
fuser -k "${PORT}/tcp" 2>/dev/null || true; sleep 0.2
LANG="$(tr -d '[:space:]' < "$ROOT/LANGUAGE" 2>/dev/null || true)"
if [[ -z "$LANG" ]]; then
  if [[ -f "$SVC/main.go" && ! -f "$SVC/main.py" ]]; then LANG=go; else LANG=python; fi
fi
cd "$SVC"
if [[ "$LANG" == go ]] && command -v go >/dev/null 2>&1; then
  nohup go run . >"$ROOT/svc.out" 2>&1 &
else
  nohup python3 main.py >"$ROOT/svc.out" 2>&1 &
fi
echo $! >"$ROOT/svc.pid"
ok=0
for _ in $(seq 1 50); do
  if curl -sf "$BASE/health" >/dev/null 2>&1; then ok=1; break; fi
  sleep 0.25
done
[[ "$ok" == 1 ]] || { echo "FAIL service_health"; tail -n 40 "$ROOT/svc.out"; exit 1; }
echo "PASS service_health"
echo "PHASE exec"
FAILED=0

PROTO=$(find "$ROOT" -path '*/protos/match/v1/match.proto' | head -n1)
echo "RUN proto_defines_get_playing_xi"
if [[ -n "$PROTO" ]] && grep -q 'rpc GetPlayingXI' "$PROTO" && grep -q 'message PlayingXI' "$PROTO"; then
  pass_case proto_defines_get_playing_xi
else
  fail_case proto_defines_get_playing_xi
fi

echo "RUN get_playing_xi_ok"
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' \
  -d '{"match_id":"m_local_t20"}' "$BASE/match.v1.MatchService/GetPlayingXI" || echo 000)
if [[ "$code" == 200 ]] && python3 - <<'PY'
import json
d=json.load(open("/tmp/b"))
assert d.get("match_id")=="m_local_t20"
home=d.get("home") or {}
away=d.get("away") or {}
assert home.get("team_id")=="t_chennai"
assert away.get("team_id")=="t_bay"
hp=home.get("players") or []
ap=away.get("players") or []
assert len(hp)>=3 and len(ap)>=2
assert any(p.get("name")=="A. Sharma" for p in hp)
assert any(p.get("is_wicket_keeper") for p in hp)
PY
then pass_case get_playing_xi_ok; else fail_case get_playing_xi_ok; echo "code=$code $(head -c200 /tmp/b)"; fi

echo "RUN unknown_match"
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' \
  -d '{"match_id":"m_missing"}' "$BASE/match.v1.MatchService/GetPlayingXI" || echo 000)
if [[ "$code" == 404 ]] || grep -qiE 'not[_ ]?found|missing' /tmp/b; then pass_case unknown_match; else fail_case unknown_match; fi
echo "PHASE postexec"
if [[ -f "$ROOT/svc.pid" ]]; then kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true; fi
fuser -k "${PORT}/tcp" 2>/dev/null || true
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
