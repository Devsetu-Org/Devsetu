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

python3 - <<'PY'
import json, pathlib, os
p=pathlib.Path(os.environ["STORE_PATH"])
d=json.loads(p.read_text())
d["matches"]["m_local_t20"]={"id":"m_local_t20","status":"live","runs":0,"wickets":0,"balls":[]}
p.write_text(json.dumps(d,indent=2)+"\n")
PY

echo "RUN heartbeat_or_comment_ping"
python3 - <<'PY' && pass_case heartbeat_or_comment_ping || fail_case heartbeat_or_comment_ping
import os, time, urllib.request
base=f"http://127.0.0.1:{os.environ.get('SCORING_PORT','8080')}"
req=urllib.request.Request(base+"/matches/m_local_t20/stream", headers={"Accept":"text/event-stream"})
deadline=time.time()+6
saw=False
with urllib.request.urlopen(req, timeout=8) as resp:
    buf=b""
    while time.time()<deadline and not saw:
        chunk=resp.read(128)
        if not chunk: break
        buf+=chunk
        if b": ping" in buf or b":heartbeat" in buf or b"event: ping" in buf or b": hb" in buf:
            saw=True
            break
assert saw, buf[:200]
PY

echo "RUN resume_no_dupes"
python3 - <<'PY' && pass_case resume_no_dupes || fail_case resume_no_dupes
import json, os, threading, time, urllib.request
base=f"http://127.0.0.1:{os.environ.get('SCORING_PORT','8080')}"

def post(runs):
    req=urllib.request.Request(base+"/matches/m_local_t20/balls", data=json.dumps({"runs":runs}).encode(), headers={"Content-Type":"application/json"}, method="POST")
    return json.load(urllib.request.urlopen(req, timeout=3))

# seed two balls while connected briefly
seen=set(); last=None
def read_n(n, headers=None, timeout=8):
    global last
    out=[]
    req=urllib.request.Request(base+"/matches/m_local_t20/stream", headers={"Accept":"text/event-stream", **(headers or {})})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        buf=""
        while len(out)<n:
            chunk=resp.read(256)
            if not chunk: break
            buf+=chunk.decode("utf-8","replace")
            while "\n\n" in buf:
                block, buf = buf.split("\n\n", 1)
                if block.startswith(":"):
                    continue
                eid=None; data=None
                for ln in block.splitlines():
                    if ln.startswith("id:"): eid=ln[3:].strip()
                    if ln.startswith("data:"): data=ln[5:].strip()
                if not data: continue
                payload=json.loads(data)
                bid=(payload.get("ball") or {}).get("id") or eid
                out.append(bid); last=bid
    return out

# First session: get 2 live events
ids1=[]
def session1():
    ids1.extend(read_n(2, timeout=10))
t=threading.Thread(target=session1); t.start(); time.sleep(0.5)
post(1); time.sleep(0.2); post(4); t.join(timeout=10)
assert len(ids1)==2 and len(set(ids1))==2, ids1
last_id=ids1[-1]
# Bowl 3 while disconnected
missed=[]
for r in (6,1,2):
    missed.append(post(r)["ball"]["id"])
# Reconnect with Last-Event-ID
ids2=read_n(3, headers={"Last-Event-ID": last_id}, timeout=10)
assert ids2==missed, (ids2, missed, last_id)
assert not set(ids2) & set(ids1), (ids1, ids2)
print("ok")
PY
echo "PHASE postexec"
if [[ -f "$ROOT/svc.pid" ]]; then kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true; fi
fuser -k "${PORT}/tcp" 2>/dev/null || true
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
