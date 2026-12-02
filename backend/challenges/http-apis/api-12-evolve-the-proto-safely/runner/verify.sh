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
ANS=$(find "$ROOT" -path '*/answers/proto-evolution.md' | head -n1)

echo "RUN proto_has_is_captain"
if [[ -n "$PROTO" ]] && grep -Eq 'bool[[:space:]]+is_captain[[:space:]]*=[[:space:]]*[0-9]+' "$PROTO"; then
  pass_case proto_has_is_captain
else
  fail_case proto_has_is_captain
fi

echo "RUN proto_no_reuse_batting_order_number"
# is_captain must not use field 3 (batting_order)
if [[ -n "$PROTO" ]] && grep -Eq 'bool[[:space:]]+is_captain[[:space:]]*=[[:space:]]*3[[:space:]]*;' "$PROTO"; then
  fail_case proto_no_reuse_batting_order_number
else
  pass_case proto_no_reuse_batting_order_number
fi

echo "RUN new_client_sees_captain"
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' \
  -d '{"match_id":"m_local_t20"}' "$BASE/match.v1.MatchService/GetPlayingXI" || echo 000)
if [[ "$code" == 200 ]] && python3 - <<'PY'
import json
d=json.load(open("/tmp/b"))
players=(d.get("home") or {}).get("players") or []
assert any(p.get("is_captain") is True for p in players), players
# old fields still present
assert all("batting_order" in p for p in players)
PY
then pass_case new_client_sees_captain; else fail_case new_client_sees_captain; fi

echo "RUN old_client_still_parses"
# old client ignores unknown fields — ensure core fields still present
if [[ "$code" == 200 ]] && python3 - <<'PY'
import json
d=json.load(open("/tmp/b"))
assert d["match_id"]=="m_local_t20"
assert d["home"]["team_id"]=="t_chennai"
assert len(d["home"]["players"])>=1
PY
then pass_case old_client_still_parses; else fail_case old_client_still_parses; fi

echo "RUN evolution_note"
if [[ -n "$ANS" ]] && grep -qiE 'field|wire|compat|reuse|number|break' "$ANS" && [[ $(wc -w < "$ANS") -ge 20 ]]; then
  pass_case evolution_note
else
  fail_case evolution_note
fi
echo "PHASE postexec"
if [[ -f "$ROOT/svc.pid" ]]; then kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true; fi
fuser -k "${PORT}/tcp" 2>/dev/null || true
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
