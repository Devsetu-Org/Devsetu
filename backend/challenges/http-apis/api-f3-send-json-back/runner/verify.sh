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

if command -v python3 >/dev/null && [[ -f "$STORE_PATH" ]]; then
  python3 - <<PY
import json, pathlib
p = pathlib.Path("$STORE_PATH")
d = json.loads(p.read_text())
for m in d.get("matches", {}).values():
    m["balls"] = []
p.write_text(json.dumps(d, indent=2) + "\n")
PY
fi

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

echo "RUN create_ball_201"
code=$(curl -sS -D /tmp/h -o /tmp/b -w '%{http_code}' -X POST \
  -H 'Content-Type: application/json' -d '{"runs":4}' \
  "$BASE/matches/${MATCH_ID}/balls" || echo 000)
ctype=$(tr -d '\r' </tmp/h | awk -F': ' 'tolower($1)=="content-type"{print $2; exit}')
if [[ "$code" == "201" ]] && echo "$ctype" | grep -qi 'application/json'; then
  pass_case create_ball_201
else
  fail_case create_ball_201
  echo "code=$code ctype=$ctype"
fi

echo "RUN ball_json_body"
if python3 - <<'PY'
import json,sys
d=json.load(open("/tmp/b"))
b=d.get("ball") or {}
sys.exit(0 if b.get("runs")==4 and b.get("id") else 1)
PY
then pass_case ball_json_body
else fail_case ball_json_body
fi

echo "RUN ball_persisted"
balls=$(curl -sS "$BASE/matches/${MATCH_ID}" || true)
echo "$balls" | grep -q '"runs": *4' && pass_case ball_persisted || fail_case ball_persisted

echo "RUN bad_json_400"
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST \
  -H 'Content-Type: application/json' -d '{not-json' \
  "$BASE/matches/${MATCH_ID}/balls" || echo 000)
[[ "$code" == "400" ]] && pass_case bad_json_400 || { fail_case bad_json_400; echo "got $code"; }

echo "PHASE postexec"
kill $(cat "$ROOT/svc.pid") 2>/dev/null || true
fuser -k "${PORT}/tcp" 2>/dev/null || true
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
