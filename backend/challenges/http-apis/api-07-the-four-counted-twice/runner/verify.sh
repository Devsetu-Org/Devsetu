#!/usr/bin/env bash
set -u
PORT="${SCORING_PORT:-8080}"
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

MATCH=m_local_t20
# reset balls
python3 - <<PY
import json, pathlib, os
p=pathlib.Path(os.environ["STORE_PATH"])
d=json.loads(p.read_text()); d["matches"]["m_local_t20"]["balls"]=[]
p.write_text(json.dumps(d,indent=2)+"\n")
PY
kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true; sleep 0.2
cd "$SVC"
if [[ "$LANG" == go ]] && command -v go >/dev/null 2>&1; then nohup go run . >"$ROOT/svc.out" 2>&1 &
else nohup python3 main.py >"$ROOT/svc.out" 2>&1 &
fi
echo $! >"$ROOT/svc.pid"
for _ in $(seq 1 40); do curl -sf "$BASE/health" >/dev/null && break; sleep 0.2; done

echo "RUN missing_key"
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{"runs":4}' "$BASE/matches/$MATCH/balls" || echo 000)
[[ "$code" == 400 || "$code" == 422 ]] && pass_case missing_key || fail_case missing_key

echo "RUN replay_same_key"
code1=$(curl -sS -o /tmp/b1 -w '%{http_code}' -X POST -H 'Content-Type: application/json' -H 'Idempotency-Key: k-four' -d '{"runs":4}' "$BASE/matches/$MATCH/balls" || echo 000)
code2=$(curl -sS -o /tmp/b2 -w '%{http_code}' -X POST -H 'Content-Type: application/json' -H 'Idempotency-Key: k-four' -d '{"runs":4}' "$BASE/matches/$MATCH/balls" || echo 000)
balls=$(curl -sS "$BASE/matches/$MATCH/balls")
count=$(python3 -c 'import json,sys; print(len(json.load(sys.stdin).get("balls",[])))' <<<"$balls")
if [[ "$code1" == 201 || "$code1" == 200 ]] && [[ "$code2" == "$code1" ]] && cmp -s /tmp/b1 /tmp/b2 && [[ "$count" == 1 ]]; then pass_case replay_same_key; else fail_case replay_same_key; echo "c1=$code1 c2=$code2 count=$count"; fi

echo "RUN conflict_different_body"
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' -H 'Idempotency-Key: k-four' -d '{"runs":1}' "$BASE/matches/$MATCH/balls" || echo 000)
[[ "$code" == 409 ]] && pass_case conflict_different_body || fail_case conflict_different_body

echo "RUN different_key_inserts"
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' -H 'Idempotency-Key: k-other' -d '{"runs":1}' "$BASE/matches/$MATCH/balls" || echo 000)
balls=$(curl -sS "$BASE/matches/$MATCH/balls")
count=$(python3 -c 'import json,sys; print(len(json.load(sys.stdin).get("balls",[])))' <<<"$balls")
[[ "$code" =~ ^20 ]] && [[ "$count" == 2 ]] && pass_case different_key_inserts || fail_case different_key_inserts
echo "PHASE postexec"
if [[ -f "$ROOT/svc.pid" ]]; then kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true; fi
fuser -k "${PORT}/tcp" 2>/dev/null || true
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
