#!/usr/bin/env bash
set -u
PORT="${SCORING_PORT:-8080}"
BASE="http://127.0.0.1:${PORT}"
ROOT="$(cd "$(dirname "$0")" && pwd)"
SVC="$ROOT/scorecard-service"
export SCORING_PORT="$PORT"
export STORE_PATH="${STORE_PATH:-$SVC/data/store.json}"
fail_case(){ echo "FAIL $1"; FAILED=1; }
pass_case(){ echo "PASS $1"; }
echo "PHASE wait"; echo "Waiting for resources… (runner ready)"
echo "PHASE preexec"; echo "Starting scorecard-service…"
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

# reset store
python3 - <<'PY'
import json, pathlib, os
p=pathlib.Path(os.environ["STORE_PATH"])
d=json.loads(p.read_text())
d["matches"]["m_local_t20"]={"id":"m_local_t20","status":"live","runs":0,"wickets":0,"balls":[]}
p.write_text(json.dumps(d,indent=2)+"\n")
PY

echo "RUN unknown_match_stream"
code=$(curl -sS -o /tmp/b -w '%{http_code}' "$BASE/matches/m_missing/stream" || echo 000)
[[ "$code" == 404 ]] && pass_case unknown_match_stream || fail_case unknown_match_stream

echo "RUN sse_receives_balls"
python3 - <<'PY' && pass_case sse_receives_balls || fail_case sse_receives_balls
import json, threading, time, urllib.request

base = "http://127.0.0.1:8080"
import os
base = f"http://127.0.0.1:{os.environ.get('SCORING_PORT','8080')}"
events = []
err = []

def reader():
    try:
        req = urllib.request.Request(base + "/matches/m_local_t20/stream", headers={"Accept": "text/event-stream"})
        with urllib.request.urlopen(req, timeout=12) as resp:
            buf = ""
            while len(events) < 2:
                chunk = resp.read(256)
                if not chunk:
                    break
                buf += chunk.decode("utf-8", errors="replace")
                while "\n\n" in buf:
                    block, buf = buf.split("\n\n", 1)
                    data_lines = [ln[5:].strip() for ln in block.splitlines() if ln.startswith("data:")]
                    if not data_lines:
                        continue
                    payload = json.loads(data_lines[-1])
                    events.append(payload)
    except Exception as e:
        err.append(str(e))

t = threading.Thread(target=reader, daemon=True)
t.start()
time.sleep(0.6)
for runs in (1, 4):
    req = urllib.request.Request(
        base + "/matches/m_local_t20/balls",
        data=json.dumps({"runs": runs}).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    urllib.request.urlopen(req, timeout=3).read()
    time.sleep(0.35)
t.join(timeout=8)
assert not err, err
assert len(events) >= 2, events
ids = []
for ev in events:
    ball = ev.get("ball") or ev
    bid = ball.get("id") if isinstance(ball, dict) else None
    assert bid, ev
    ids.append(bid)
assert len(ids) == len(set(ids)), ids
print("ok", ids)
PY

echo "RUN post_still_works"
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{"runs":2}' "$BASE/matches/m_local_t20/balls" || echo 000)
[[ "$code" == 201 || "$code" == 200 ]] && pass_case post_still_works || fail_case post_still_works
echo "PHASE postexec"
if [[ -f "$ROOT/svc.pid" ]]; then kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true; fi
fuser -k "${PORT}/tcp" 2>/dev/null || true
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
