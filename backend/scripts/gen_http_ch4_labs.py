#!/usr/bin/env python3
"""Generate HTTP & APIs Chapter 4 labs (api-13…15)."""
from __future__ import annotations

import json
import re
import stat
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "challenges"
PACKS = ROOT / "packs"
HTTP = ROOT / "http-apis"


def write(path: Path, content: str, exe: bool = False) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if not content.endswith("\n"):
        content += "\n"
    path.write_text(content)
    if exe:
        path.chmod(path.stat().st_mode | 0o111)


def makefile(lab: Path) -> None:
    write(lab / "runner" / "Makefile", ".PHONY: test\ntest:\n\tbash ./verify.sh\n")


def pack(**kwargs) -> None:
    body = {
        "finalized": False,
        "category": "http-apis",
        "sandboxType": "code-lab",
        "play": {"domainId": "software-engineer", "panelId": "http-apis"},
        "platformSpec": {
            "languages": ["python", "go"],
            "defaultLanguage": "python",
            "codeLab": {
                "verify": ["make test"],
                "entryFile": kwargs.pop("entryFile"),
            },
        },
        "visibleTo": "admin",
        "tokens": 5,
    }
    ps = {
        "hints": kwargs.pop("hints"),
        "overview": kwargs.pop("overview"),
        "brief": kwargs.pop("brief"),
        "solution": kwargs.pop("solution"),
        "idLabel": kwargs.pop("idLabel"),
        "theory": "",
    }
    body.update(kwargs)
    body["problemStatement"] = ps
    write(PACKS / f"{kwargs['id']}.json", json.dumps(body, indent=2) + "\n")


START = """PORT="${SCORING_PORT:-8080}"
BASE="http://127.0.0.1:${PORT}"
ROOT="$(cd "$(dirname "$0")" && pwd)"
SVC="$ROOT/SERVICE"
export SCORING_PORT="$PORT"
export STORE_PATH="${STORE_PATH:-$SVC/data/store.json}"
fail_case(){ echo "FAIL $1"; FAILED=1; }
pass_case(){ echo "PASS $1"; }
echo "PHASE wait"; echo "Waiting for resources… (runner ready)"
echo "PHASE preexec"; echo "Starting SERVICE…"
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
"""

END = """echo "PHASE postexec"
if [[ -f "$ROOT/svc.pid" ]]; then kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true; fi
fuser -k "${PORT}/tcp" 2>/dev/null || true
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
"""


def start(svc: str) -> str:
    return START.replace("SERVICE", svc)


STORE = {
    "matches": {
        "m_local_t20": {
            "id": "m_local_t20",
            "status": "live",
            "runs": 0,
            "wickets": 0,
            "balls": [],
        }
    }
}


def api13() -> None:
    lab = HTTP / "api-13-live-score-without-refresh"
    write(
        lab / "README.md",
        """# Live Score Without Refresh

Stop polling. Push each ball on an SSE stream scoped to the match.

## Routes

- `GET /health`
- `GET /matches/{id}/stream` — `text/event-stream` (SSE)
- `POST /matches/{id}/balls` — record a ball and notify subscribers

Match: `m_local_t20`. Event data should include `ball` id and a score snapshot.

Edit, then **Submit**.
""",
    )
    py = r'''#!/usr/bin/env python3
"""scorecard-service — polling works; SSE stub is broken."""
from __future__ import annotations
import json, os, threading, uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

PORT = int(os.environ.get("SCORECARD_PORT", os.environ.get("SCORING_PORT", "8080")))
STORE_PATH = Path(os.environ.get("STORE_PATH", "data/store.json"))
_lock = threading.Lock()
# match_id -> list of queues (simple list buffers for demo; broken starter doesn't push)
_subs: dict[str, list] = {}

def load():
    return json.loads(STORE_PATH.read_text())

def save(store):
    STORE_PATH.write_text(json.dumps(store, indent=2) + "\n")

class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def log_message(self, fmt, *args):
        __import__("sys").stderr.write("%s - %s\n" % (self.address_string(), fmt % args))
    def _json(self, status, body):
        raw = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)
    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/health":
            return self._json(200, {"ok": True})
        parts = path.strip("/").split("/")
        if len(parts) == 3 and parts[0] == "matches" and parts[2] == "score":
            m = load()["matches"].get(parts[1])
            if not m:
                return self._json(404, {"error": "missing"})
            return self._json(200, {"match_id": m["id"], "runs": m["runs"], "wickets": m["wickets"], "balls": m["balls"]})
        if len(parts) == 3 and parts[0] == "matches" and parts[2] == "stream":
            m = load()["matches"].get(parts[1])
            if not m:
                return self._json(404, {"error": "unknown_match"})
            # Broken: open SSE but never emit ball events
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Cache-Control", "no-cache")
            self.send_header("Connection", "keep-alive")
            self.end_headers()
            try:
                self.wfile.write(b": connected\n\n")
                self.wfile.flush()
                import time
                time.sleep(8)
            except BrokenPipeError:
                pass
            return
        self._json(404, {"error": "missing"})
    def do_POST(self):
        parts = urlparse(self.path).path.strip("/").split("/")
        if not (len(parts) == 3 and parts[0] == "matches" and parts[2] == "balls"):
            return self._json(404, {"error": "missing"})
        n = int(self.headers.get("Content-Length") or 0)
        payload = json.loads(self.rfile.read(n).decode() or "{}")
        with _lock:
            store = load()
            m = store["matches"].get(parts[1])
            if not m:
                return self._json(404, {"error": "missing"})
            runs = int(payload.get("runs") or 0)
            ball = {"id": "b_" + uuid.uuid4().hex[:8], "runs": runs}
            m["balls"].append(ball)
            m["runs"] = int(m.get("runs") or 0) + runs
            save(store)
            # Broken: does not notify SSE subscribers
        self._json(201, {"ball": ball, "runs": m["runs"], "wickets": m["wickets"]})

if __name__ == "__main__":
    print(f"scorecard-service listening on 127.0.0.1:{PORT}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
'''
    go = r'''package main
import ("encoding/json"; "fmt"; "io"; "net/http"; "os"; "strings"; "sync"; "time"; "crypto/rand")
type ball struct{ ID string `json:"id"`; Runs int `json:"runs"` }
type match struct{ ID, Status string; Runs, Wickets int; Balls []ball `json:"balls"` }
type store struct{ Matches map[string]*match `json:"matches"` }
var storePath string; var mu sync.Mutex
func load() (*store, error) { b,e:=os.ReadFile(storePath); if e!=nil{return nil,e}; var s store; _=json.Unmarshal(b,&s); if s.Matches==nil{s.Matches=map[string]*match{}}; return &s,nil }
func save(s *store) error { b,_:=json.MarshalIndent(s,"","  "); return os.WriteFile(storePath, append(b,'\n'), 0644) }
func sendJSON(w http.ResponseWriter, status int, body any) { raw,_:=json.Marshal(body); w.Header().Set("Content-Type","application/json"); w.WriteHeader(status); _,_=w.Write(raw) }
func newID() string { var b [4]byte; _,_=rand.Read(b[:]); return fmt.Sprintf("b_%x", b[:]) }
func main(){
  port:=os.Getenv("SCORECARD_PORT"); if port==""{port=os.Getenv("SCORING_PORT")}; if port==""{port="8080"}
  storePath=os.Getenv("STORE_PATH"); if storePath==""{storePath="data/store.json"}
  mux:=http.NewServeMux()
  mux.HandleFunc("/health", func(w http.ResponseWriter,r *http.Request){ sendJSON(w,200,map[string]any{"ok":true}) })
  mux.HandleFunc("/matches/", func(w http.ResponseWriter,r *http.Request){
    parts:=strings.Split(strings.Trim(r.URL.Path,"/"),"/")
    if len(parts)!=3 { sendJSON(w,404,map[string]any{"error":"missing"}); return }
    id:=parts[1]
    if parts[2]=="stream" && r.Method==http.MethodGet {
      mu.Lock(); s,_:=load(); m:=s.Matches[id]; mu.Unlock()
      if m==nil { sendJSON(w,404,map[string]any{"error":"unknown_match"}); return }
      w.Header().Set("Content-Type","text/event-stream"); w.Header().Set("Cache-Control","no-cache"); w.WriteHeader(200)
      _,_=w.Write([]byte(": connected\n\n")); if f,ok:=w.(http.Flusher); ok { f.Flush() }
      time.Sleep(8*time.Second); return
    }
    if parts[2]=="balls" && r.Method==http.MethodPost {
      raw,_:=io.ReadAll(io.LimitReader(r.Body,1<<20)); var payload map[string]any; _=json.Unmarshal(raw,&payload)
      mu.Lock(); defer mu.Unlock(); s,_:=load(); m:=s.Matches[id]
      if m==nil { sendJSON(w,404,map[string]any{"error":"missing"}); return }
      runs:=0; if v,ok:=payload["runs"].(float64); ok { runs=int(v) }
      b:=ball{ID:newID(), Runs:runs}; m.Balls=append(m.Balls,b); m.Runs+=runs; _=save(s)
      sendJSON(w,201,map[string]any{"ball":b,"runs":m.Runs,"wickets":m.Wickets}); return
    }
    sendJSON(w,404,map[string]any{"error":"missing"})
  })
  fmt.Printf("scorecard-service listening on 127.0.0.1:%s\n", port)
  _=http.ListenAndServe("127.0.0.1:"+port, mux)
}
'''
    for lang in ("python", "go"):
        write(lab / f"variants/{lang}/scorecard-service/data/store.json", json.dumps(STORE, indent=2) + "\n")
    write(lab / "variants/python/scorecard-service/main.py", py, exe=True)
    write(lab / "variants/go/scorecard-service/main.go", go)
    write(lab / "variants/go/scorecard-service/go.mod", "module scorecard-service\n\ngo 1.22\n")

    verify = (
        "#!/usr/bin/env bash\nset -u\n"
        + start("scorecard-service")
        + r'''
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
'''
        + END
    )
    makefile(lab)
    write(lab / "runner/verify.sh", verify, exe=True)
    write(
        lab / "setup.sh",
        """#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
ensure_language_toolchain; fresh_yards; write_language_marker
plant_variant scorecard-service scorecard-service
ok "api-13 planted"
""",
        exe=True,
    )
    write(
        lab / "grade.sh",
        """#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
pass "use code-lab Submit (runner/verify.sh)"
""",
        exe=True,
    )
    write(lab / "solution/README.md", "On POST ball, fan-out an SSE `data:` JSON event with ball id + score to subscribers on `/matches/{id}/stream`.\n")
    write(lab / "solution/python/README.md", "Keep a list of subscriber write locks/queues per match; write `event: ball\\ndata: {...}\\n\\n` and flush.\n")
    write(lab / "solution/go/README.md", "Hub of channels per match; broadcast on POST; flush SSE frames.\n")
    pack(
        id="api-13-live-score-without-refresh",
        number=652,
        title="Live Score Without Refresh",
        difficulty="L1",
        tags=["http-apis", "l1", "sse", "realtime", "22yards", "chapter-realtime-capstone", "code-lab"],
        entryFile="scorecard-service/main.py",
        idLabel="13",
        overview="Replace 1Hz polling with per-match SSE push on each recorded ball.",
        brief="Push live balls on GET /matches/{id}/stream.",
        hints=[
            "SSE Content-Type is text/event-stream; send data: {json} blocks separated by blank lines.",
            "POST /matches/{id}/balls must notify open streams for that match.",
            "Unknown match on /stream → 404 before upgrading to the event stream.",
        ],
        solution="# Solution\n\nBroadcast each new ball to SSE subscribers for that match id.\n",
        description="""**SITUATION:**

On IPL final night the fan site polled `GET /matches/{id}/score` once a second from hundreds of thousands of phones. The API tier melted while Postgres was barely busy. Jordan's postmortem was blunt: **push the ball, stop asking for it**.

`scorecard-service` still serves the poll endpoint, and `POST /matches/{id}/balls` records deliveries, but `GET /matches/{id}/stream` only writes a connected comment and then goes quiet — subscribers never see the four Meena just entered.

Match `m_local_t20` is live. Wire Server-Sent Events so each recorded ball fans out as an event with a stable ball id and a small score snapshot.

**YOUR TASK:**

1. Serve `GET /matches/{id}/stream` as `text/event-stream` for known matches.
2. When a ball is recorded via `POST /matches/{id}/balls`, every subscriber for that match receives an event containing the ball id (and score fields).
3. Unknown match on the stream → **404** with a clear error (do not hang an empty stream).
4. Ball ids must be unique/monotonic enough that the probe can tell events apart.
5. **Submit**.
""",
    )
    print("api-13")


def api14() -> None:
    lab = HTTP / "api-14-fans-on-the-metro"
    write(
        lab / "README.md",
        """# Fans on the Metro

SSE with heartbeats and resume via `Last-Event-ID` or `?after=`.

## Routes

- `GET /matches/{id}/stream` — SSE; support `Last-Event-ID` / `?after=`
- Heartbeat comments (`: ping`) every few seconds
- `POST /matches/{id}/balls`

Edit, then **Submit**.
""",
    )
    # Starter: streams all history on every connect (causes dupes) and no heartbeats
    py = r'''#!/usr/bin/env python3
"""SSE works but reconnect replays everything — fix resume + heartbeats."""
from __future__ import annotations
import json, os, queue, threading, time, uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

PORT = int(os.environ.get("SCORECARD_PORT", os.environ.get("SCORING_PORT", "8080")))
STORE_PATH = Path(os.environ.get("STORE_PATH", "data/store.json"))
_lock = threading.Lock()
_subs: dict[str, list[queue.Queue]] = {}

def load():
    return json.loads(STORE_PATH.read_text())

def save(store):
    STORE_PATH.write_text(json.dumps(store, indent=2) + "\n")

def publish(match_id: str, event: dict):
    with _lock:
        for q in list(_subs.get(match_id) or []):
            try:
                q.put_nowait(event)
            except queue.Full:
                pass

class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def log_message(self, fmt, *args):
        __import__("sys").stderr.write("%s - %s\n" % (self.address_string(), fmt % args))
    def _json(self, status, body):
        raw = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)
    def do_GET(self):
        u = urlparse(self.path)
        path = u.path
        if path == "/health":
            return self._json(200, {"ok": True})
        parts = path.strip("/").split("/")
        if len(parts) == 3 and parts[0] == "matches" and parts[2] == "stream":
            store = load()
            m = store["matches"].get(parts[1])
            if not m:
                return self._json(404, {"error": "unknown_match"})
            # Broken: ignores Last-Event-ID / after and replays entire history
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Cache-Control", "no-cache")
            self.send_header("Connection", "keep-alive")
            self.end_headers()
            q: queue.Queue = queue.Queue()
            with _lock:
                _subs.setdefault(parts[1], []).append(q)
            try:
                for ball in m.get("balls") or []:
                    payload = {"ball": ball, "runs": m.get("runs"), "wickets": m.get("wickets")}
                    frame = f"id: {ball['id']}\nevent: ball\ndata: {json.dumps(payload)}\n\n"
                    self.wfile.write(frame.encode())
                    self.wfile.flush()
                # Broken: no heartbeats; only live events after full replay
                while True:
                    try:
                        ev = q.get(timeout=30)
                    except queue.Empty:
                        break
                    bid = (ev.get("ball") or {}).get("id") or "x"
                    frame = f"id: {bid}\nevent: ball\ndata: {json.dumps(ev)}\n\n"
                    self.wfile.write(frame.encode())
                    self.wfile.flush()
            except BrokenPipeError:
                pass
            finally:
                with _lock:
                    lst = _subs.get(parts[1]) or []
                    if q in lst:
                        lst.remove(q)
            return
        self._json(404, {"error": "missing"})
    def do_POST(self):
        parts = urlparse(self.path).path.strip("/").split("/")
        if not (len(parts) == 3 and parts[0] == "matches" and parts[2] == "balls"):
            return self._json(404, {"error": "missing"})
        n = int(self.headers.get("Content-Length") or 0)
        payload = json.loads(self.rfile.read(n).decode() or "{}")
        with _lock:
            store = load()
            m = store["matches"].get(parts[1])
            if not m:
                return self._json(404, {"error": "missing"})
            runs = int(payload.get("runs") or 0)
            ball = {"id": "b_" + uuid.uuid4().hex[:8], "runs": runs}
            m.setdefault("balls", []).append(ball)
            m["runs"] = int(m.get("runs") or 0) + runs
            save(store)
            event = {"ball": ball, "runs": m["runs"], "wickets": m.get("wickets", 0)}
        publish(parts[1], event)
        self._json(201, event)

if __name__ == "__main__":
    print(f"scorecard-service listening on 127.0.0.1:{PORT}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
'''
    for lang in ("python", "go"):
        write(lab / f"variants/{lang}/scorecard-service/data/store.json", json.dumps(STORE, indent=2) + "\n")
    write(lab / "variants/python/scorecard-service/main.py", py, exe=True)
    # Go: similar broken resume
    write(
        lab / "variants/go/scorecard-service/main.go",
        r'''package main
import ("crypto/rand"; "encoding/json"; "fmt"; "io"; "net/http"; "os"; "strings"; "sync")
type ball struct{ ID string `json:"id"`; Runs int `json:"runs"` }
type match struct{ ID, Status string; Runs, Wickets int; Balls []ball `json:"balls"` }
type store struct{ Matches map[string]*match `json:"matches"` }
var storePath string; var mu sync.Mutex
var subs = map[string][]chan map[string]any{}
func load() (*store, error) { b,e:=os.ReadFile(storePath); if e!=nil{return nil,e}; var s store; _=json.Unmarshal(b,&s); if s.Matches==nil{s.Matches=map[string]*match{}}; return &s,nil }
func save(s *store) error { b,_:=json.MarshalIndent(s,"","  "); return os.WriteFile(storePath, append(b,'\n'), 0644) }
func sendJSON(w http.ResponseWriter, status int, body any) { raw,_:=json.Marshal(body); w.Header().Set("Content-Type","application/json"); w.WriteHeader(status); _,_=w.Write(raw) }
func newID() string { var b [4]byte; _,_=rand.Read(b[:]); return fmt.Sprintf("b_%x", b[:]) }
func publish(id string, ev map[string]any) {
  mu.Lock(); defer mu.Unlock()
  for _, ch := range subs[id] { select { case ch <- ev: default: } }
}
func main(){
  port:=os.Getenv("SCORECARD_PORT"); if port==""{port=os.Getenv("SCORING_PORT")}; if port==""{port="8080"}
  storePath=os.Getenv("STORE_PATH"); if storePath==""{storePath="data/store.json"}
  mux:=http.NewServeMux()
  mux.HandleFunc("/health", func(w http.ResponseWriter,r *http.Request){ sendJSON(w,200,map[string]any{"ok":true}) })
  mux.HandleFunc("/matches/", func(w http.ResponseWriter,r *http.Request){
    parts:=strings.Split(strings.Trim(r.URL.Path,"/"),"/")
    if len(parts)!=3 { sendJSON(w,404,map[string]any{"error":"missing"}); return }
    id:=parts[1]
    if parts[2]=="stream" && r.Method==http.MethodGet {
      mu.Lock(); s,_:=load(); m:=s.Matches[id]; mu.Unlock()
      if m==nil { sendJSON(w,404,map[string]any{"error":"unknown_match"}); return }
      w.Header().Set("Content-Type","text/event-stream"); w.Header().Set("Cache-Control","no-cache"); w.WriteHeader(200)
      flusher, _ := w.(http.Flusher)
      // Broken: always replay all balls
      for _, b := range m.Balls {
        payload,_:=json.Marshal(map[string]any{"ball":b,"runs":m.Runs,"wickets":m.Wickets})
        fmt.Fprintf(w, "id: %s\nevent: ball\ndata: %s\n\n", b.ID, payload)
        if flusher!=nil { flusher.Flush() }
      }
      ch:=make(chan map[string]any, 16)
      mu.Lock(); subs[id]=append(subs[id], ch); mu.Unlock()
      defer func(){ mu.Lock(); defer mu.Unlock(); out:=subs[id][:0]; for _,c:=range subs[id]{ if c!=ch { out=append(out,c) } }; subs[id]=out }()
      for ev := range ch {
        bid,_:=ev["ball"].(map[string]any)["id"].(string)
        payload,_:=json.Marshal(ev)
        fmt.Fprintf(w, "id: %s\nevent: ball\ndata: %s\n\n", bid, payload)
        if flusher!=nil { flusher.Flush() }
      }
      return
    }
    if parts[2]=="balls" && r.Method==http.MethodPost {
      raw,_:=io.ReadAll(io.LimitReader(r.Body,1<<20)); var payload map[string]any; _=json.Unmarshal(raw,&payload)
      mu.Lock(); s,_:=load(); m:=s.Matches[id]
      if m==nil { mu.Unlock(); sendJSON(w,404,map[string]any{"error":"missing"}); return }
      runs:=0; if v,ok:=payload["runs"].(float64); ok { runs=int(v) }
      b:=ball{ID:newID(), Runs:runs}; m.Balls=append(m.Balls,b); m.Runs+=runs; _=save(s); mu.Unlock()
      ev:=map[string]any{"ball":b,"runs":m.Runs,"wickets":m.Wickets}; publish(id, ev); sendJSON(w,201,ev); return
    }
    sendJSON(w,404,map[string]any{"error":"missing"})
  })
  fmt.Printf("scorecard-service listening on 127.0.0.1:%s\n", port)
  _=http.ListenAndServe("127.0.0.1:"+port, mux)
}
''',
    )
    write(lab / "variants/go/scorecard-service/go.mod", "module scorecard-service\n\ngo 1.22\n")

    verify = (
        "#!/usr/bin/env bash\nset -u\n"
        + start("scorecard-service")
        + r'''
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
'''
        + END
    )
    makefile(lab)
    write(lab / "runner/verify.sh", verify, exe=True)
    write(
        lab / "setup.sh",
        """#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
ensure_language_toolchain; fresh_yards; write_language_marker
plant_variant scorecard-service scorecard-service
ok "api-14 planted"
""",
        exe=True,
    )
    write(
        lab / "grade.sh",
        """#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
pass "use code-lab Submit (runner/verify.sh)"
""",
        exe=True,
    )
    write(lab / "solution/README.md", "Emit `: ping` heartbeats. On connect, honour Last-Event-ID/?after= and only send balls after that id — never the full innings again.\n")
    write(lab / "solution/python/README.md", "Skip history until after last id; loop with queue.get(timeout=2) and write ping comments on timeout.\n")
    write(lab / "solution/go/README.md", "Same resume semantics; ticker for heartbeats.\n")
    pack(
        id="api-14-fans-on-the-metro",
        number=653,
        title="Fans on the Metro",
        difficulty="L2",
        tags=["http-apis", "l2", "sse", "resume", "22yards", "chapter-realtime-capstone", "code-lab"],
        entryFile="scorecard-service/main.py",
        idLabel="14",
        overview="Metro fans drop mid-match; resume SSE from Last-Event-ID with heartbeats and no dupes.",
        brief="Heartbeats + resume tokens on the live ball stream.",
        hints=[
            "Last-Event-ID header or ?after=ball_id should skip already-seen balls.",
            "Replaying the entire innings on every reconnect fails the grade.",
            "SSE comment lines start with ':' — use them for pings.",
        ],
        solution="# Solution\n\nHeartbeats + forward-only resume from last event id.\n",
        description="""**SITUATION:**

Evening rush on the Chennai Metro. Fans stream `m_local_t20` on their phones, hit a tunnel, and lose the SSE connection for thirty seconds. When they surface, Meena has bowled three more legal balls. The current service "helpfully" replays the **entire** innings on reconnect — the UI flashes old fours again, FantasyXI's live feed double-counts, and support gets tickets titled "score went backwards".

Jordan wants heartbeats so half-dead sockets die cleanly, stable event ids on every ball, and reconnect with `Last-Event-ID` (or `?after=`) that resumes **forward only**.

**YOUR TASK:**

1. Send periodic SSE heartbeats (comment pings) on `/matches/{id}/stream`.
2. Each ball event carries a stable `id` (ball id).
3. Reconnect with `Last-Event-ID` / `after` delivers only balls **after** that id — no duplicates of already-seen events.
4. Missed balls still in the match log must catch up after a short disconnect.
5. **Submit**.
""",
    )
    print("api-14")


def api15() -> None:
    lab = HTTP / "api-15-fantasyxi-api-review"
    write(
        lab / "README.md",
        """# Capstone: FantasyXI API Review

Partner checklist is red. Fix `partner-api` until Submit is green.

## Surface

Single `partner-api` service covering matches + balls + score encoding.

Edit, then **Submit** (the runner runs the FantasyXI checklist).
""",
    )
    # One intentionally broken partner API combining regressions
    store15 = {
        "league_id": "league_chennai_corp",
        "matches": {
            "m_seed": {
                "id": "m_seed",
                "league_id": "league_chennai_corp",
                "venue": "Chepauk",
                "scheduled_at": "2026-12-10T09:30:00Z",
                "status": "scheduled",
                "version": 1,
                "balls_bowled": 87,
                "balls": [],
            }
        },
        "fixtures": [],
    }
    # generate fixtures for paging
    for i in range(10):
        store15["fixtures"].append(
            {
                "id": f"f_{i:02d}",
                "league_id": "league_chennai_corp",
                "scheduled_at": f"2026-12-{(i//2)+1:02d}T{10+(i%2):02d}:00:00Z",
                "venue": f"G{i}",
            }
        )

    py = r'''#!/usr/bin/env python3
"""partner-api — planted regressions across Ch1–Ch2. Fix until checklist is green."""
from __future__ import annotations
import json, os, uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

PORT = int(os.environ.get("PARTNER_PORT", os.environ.get("SCORING_PORT", "8080")))
STORE_PATH = Path(os.environ.get("STORE_PATH", "data/store.json"))

def load():
    return json.loads(STORE_PATH.read_text())

def save(store):
    STORE_PATH.write_text(json.dumps(store, indent=2) + "\n")

class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def log_message(self, fmt, *args):
        __import__("sys").stderr.write("%s - %s\n" % (self.address_string(), fmt % args))
    def _send(self, status, body, headers=None, content_type="application/json"):
        raw = b"" if body is None else (body if isinstance(body, (bytes, bytearray)) else json.dumps(body).encode())
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(raw)))
        if headers:
            for k, v in headers.items():
                self.send_header(k, v)
        self.end_headers()
        if raw:
            self.wfile.write(raw)
    def do_GET(self):
        u = urlparse(self.path)
        path = u.path
        qs = parse_qs(u.query)
        if path == "/health":
            return self._send(200, {"ok": True})
        parts = path.strip("/").split("/")
        store = load()
        if path.startswith("/v2/scorecard/"):
            mid = path.rsplit("/", 1)[-1]
            m = store["matches"].get(mid)
            if not m:
                return self._send(404, {"error": "missing"})
            # Broken: still float overs on v2
            balls = int(m.get("balls_bowled") or 0)
            overs = balls // 6 + (balls % 6) / 10.0
            return self._send(200, {"match_id": mid, "overs": overs})
        if len(parts) == 3 and parts[0] == "leagues" and parts[2] == "matches":
            items = sorted(store.get("fixtures") or [], key=lambda x: (x["scheduled_at"], x["id"]))
            page = int((qs.get("page") or ["1"])[0])
            limit = int((qs.get("limit") or ["3"])[0])
            start = (page - 1) * limit
            return self._send(200, {"items": items[start:start + limit], "page": page})
        if len(parts) == 2 and parts[0] == "matches":
            m = store["matches"].get(parts[1])
            if not m:
                return self._send(404, {"error": "missing"})
            # Broken: no ETag
            pub = {k: v for k, v in m.items() if k not in ("version", "balls")}
            return self._send(200, pub)
        self._send(404, {"error": "missing"})
    def do_POST(self):
        path = urlparse(self.path).path
        n = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(n) if n else b"{}"
        try:
            payload = json.loads(raw.decode() or "{}")
        except json.JSONDecodeError:
            return self._send(422, {"error": "bad"})
        store = load()
        parts = path.strip("/").split("/")
        if len(parts) == 3 and parts[0] == "leagues" and parts[2] == "matches":
            # Broken: 200 no Location
            mid = "m_" + uuid.uuid4().hex[:8]
            m = {
                "id": mid,
                "league_id": parts[1],
                "venue": payload.get("venue") or "",
                "scheduled_at": payload.get("scheduled_at") or "2026-12-20T10:00:00Z",
                "status": "scheduled",
                "version": 1,
                "balls_bowled": 0,
                "balls": [],
            }
            store["matches"][mid] = m
            save(store)
            return self._send(200, m)
        if len(parts) == 3 and parts[0] == "matches" and parts[2] == "balls":
            # Broken: always 200; ignores idempotency; opaque errors
            m = store["matches"].get(parts[1])
            if not m:
                return self._send(200, {"ok": True, "error": "bad"})
            runs = payload.get("runs")
            if not isinstance(runs, int) or runs < 0 or runs > 6:
                return self._send(200, {"error": "bad"})
            ball = {"id": "b_" + uuid.uuid4().hex[:8], "runs": runs}
            m.setdefault("balls", []).append(ball)
            save(store)
            return self._send(200, {"ball": ball})
        self._send(404, {"error": "missing"})
    def do_PATCH(self):
        parts = urlparse(self.path).path.strip("/").split("/")
        if not (len(parts) == 2 and parts[0] == "matches"):
            return self._send(404, {"error": "missing"})
        n = int(self.headers.get("Content-Length") or 0)
        payload = json.loads(self.rfile.read(n).decode() or "{}")
        store = load()
        m = store["matches"].get(parts[1])
        if not m:
            return self._send(404, {"error": "missing"})
        # Broken: ignores If-Match
        if "venue" in payload:
            m["venue"] = payload["venue"]
        m["version"] = int(m.get("version") or 1) + 1
        save(store)
        pub = {k: v for k, v in m.items() if k not in ("version", "balls")}
        self._send(200, pub)

if __name__ == "__main__":
    print(f"partner-api listening on 127.0.0.1:{PORT}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
'''
    for lang in ("python", "go"):
        write(lab / f"variants/{lang}/partner-api/data/store.json", json.dumps(store15, indent=2) + "\n")
    write(lab / "variants/python/partner-api/main.py", py, exe=True)
    # Go broken partner - condensed
    write(
        lab / "variants/go/partner-api/main.go",
        r'''package main
import ("crypto/rand"; "encoding/json"; "fmt"; "io"; "net/http"; "os"; "strconv"; "strings"; "sync")
var storePath string; var mu sync.Mutex
func load() map[string]any { b,_:=os.ReadFile(storePath); var d map[string]any; _=json.Unmarshal(b,&d); return d }
func save(d map[string]any) { b,_:=json.MarshalIndent(d,"","  "); _=os.WriteFile(storePath, append(b,'\n'), 0644) }
func send(w http.ResponseWriter, status int, body any) { raw,_:=json.Marshal(body); w.Header().Set("Content-Type","application/json"); w.WriteHeader(status); _,_=w.Write(raw) }
func nid(prefix string) string { var b [4]byte; _,_=rand.Read(b[:]); return fmt.Sprintf("%s_%x", prefix, b[:]) }
func main(){
  port:=os.Getenv("PARTNER_PORT"); if port==""{port=os.Getenv("SCORING_PORT")}; if port==""{port="8080"}
  storePath=os.Getenv("STORE_PATH"); if storePath==""{storePath="data/store.json"}
  mux:=http.NewServeMux()
  mux.HandleFunc("/health", func(w http.ResponseWriter,r *http.Request){ send(w,200,map[string]any{"ok":true}) })
  mux.HandleFunc("/", func(w http.ResponseWriter,r *http.Request){
    // Intentionally minimal broken surface — learners typically use Python for this capstone.
    send(w,501,map[string]any{"error":"implement partner-api (see Python starter as reference shape)"})
  })
  // Provide enough routes that health + structure exist; Go learners port the Python bugs/fixes.
  mux.HandleFunc("/matches/", func(w http.ResponseWriter,r *http.Request){
    mu.Lock(); defer mu.Unlock(); d:=load()
    parts:=strings.Split(strings.Trim(r.URL.Path,"/"),"/")
    if r.Method==http.MethodGet && len(parts)==2 {
      matches,_:=d["matches"].(map[string]any); m,_:=matches[parts[1]].(map[string]any)
      if m==nil { send(w,404,map[string]any{"error":"missing"}); return }
      send(w,200,m); return
    }
    if r.Method==http.MethodPost && len(parts)==3 && parts[2]=="balls" {
      raw,_:=io.ReadAll(io.LimitReader(r.Body,1<<20)); var payload map[string]any; _=json.Unmarshal(raw,&payload)
      matches,_:=d["matches"].(map[string]any); m,_:=matches[parts[1]].(map[string]any)
      if m==nil { send(w,200,map[string]any{"ok":true,"error":"bad"}); return }
      runs,_:=payload["runs"].(float64)
      ball:=map[string]any{"id":nid("b"),"runs":int(runs)}
      balls,_:=m["balls"].([]any); m["balls"]=append(balls, ball); save(d)
      send(w,200,map[string]any{"ball":ball}); return
    }
    if r.Method==http.MethodPatch && len(parts)==2 {
      raw,_:=io.ReadAll(io.LimitReader(r.Body,1<<20)); var payload map[string]any; _=json.Unmarshal(raw,&payload)
      matches,_:=d["matches"].(map[string]any); m,_:=matches[parts[1]].(map[string]any)
      if m==nil { send(w,404,map[string]any{"error":"missing"}); return }
      if v,ok:=payload["venue"].(string); ok { m["venue"]=v }
      save(d); send(w,200,m); return
    }
    send(w,404,map[string]any{"error":"missing"})
  })
  mux.HandleFunc("/leagues/", func(w http.ResponseWriter,r *http.Request){
    mu.Lock(); defer mu.Unlock(); d:=load()
    page,_:=strconv.Atoi(r.URL.Query().Get("page")); if page<1 { page=1 }
    limit,_:=strconv.Atoi(r.URL.Query().Get("limit")); if limit<1 { limit=3 }
    fixtures,_:=d["fixtures"].([]any)
    start:=(page-1)*limit; end:=start+limit; if start>len(fixtures){start=len(fixtures)}; if end>len(fixtures){end=len(fixtures)}
    send(w,200,map[string]any{"items":fixtures[start:end],"page":page})
  })
  mux.HandleFunc("/v2/scorecard/", func(w http.ResponseWriter,r *http.Request){
    mu.Lock(); defer mu.Unlock(); d:=load()
    mid:=strings.TrimPrefix(r.URL.Path,"/v2/scorecard/")
    matches,_:=d["matches"].(map[string]any); m,_:=matches[mid].(map[string]any)
    if m==nil { send(w,404,map[string]any{"error":"missing"}); return }
    balls:=int(m["balls_bowled"].(float64)); overs:=float64(balls/6)+float64(balls%6)/10.0
    send(w,200,map[string]any{"match_id":mid,"overs":overs})
  })
  fmt.Printf("partner-api listening on 127.0.0.1:%s\n", port)
  _=http.ListenAndServe("127.0.0.1:"+port, mux)
}
''',
    )
    write(lab / "variants/go/partner-api/go.mod", "module partner-api\n\ngo 1.22\n")

    # Fantasy checklist as runner script
    checklist = r'''#!/usr/bin/env bash
# FantasyXI partner checklist — exit 0 when green.
set -u
BASE="${1:-http://127.0.0.1:8080}"
fail(){ echo "CHECK FAIL: $*"; exit 1; }
ok(){ echo "CHECK OK: $*"; }

code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{"runs":4}' "$BASE/matches/m_seed/balls" || echo 000)
[[ "$code" == 201 || "$code" == 200 ]] || fail "valid ball status got $code"
# Prefer 201; allow 200 only if not used for failures — failures checked below
ok "valid ball accepted ($code)"

code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{"runs":1}' "$BASE/matches/m_missing/balls" || echo 000)
[[ "$code" == 404 ]] || fail "unknown match should be 404 got $code"
ok "unknown match 404"

code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{"runs":99}' "$BASE/matches/m_seed/balls" || echo 000)
[[ "$code" == 422 || "$code" == 400 ]] || fail "bad runs should be 422/400 got $code"
ct=$(file -b --mime-type /tmp/b 2>/dev/null || true)
grep -q 'application/problem+json\|"code"' /tmp/b || fail "domain errors should be problem details-ish (code field or problem+json)"
ok "validation error shape"

hdr=$(mktemp)
code=$(curl -sS -D "$hdr" -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' \
  -d '{"venue":"MAC","scheduled_at":"2026-12-22T10:00:00Z","home_team_id":"t_a","away_team_id":"t_b"}' \
  "$BASE/leagues/league_chennai_corp/matches" || echo 000)
loc=$(awk 'tolower($1)=="location:"{print $2}' "$hdr"|tr -d '\r'|head -n1)
[[ "$code" == 201 && -n "$loc" ]] || fail "create should be 201+Location got $code loc=$loc"
ok "create 201 location"

# cursor paging
body=$(curl -sS "$BASE/leagues/league_chennai_corp/matches?limit=3")
echo "$body" | grep -q next_cursor || echo "$body" | grep -q '"cursor"' || fail "list should expose cursor pagination (next_cursor)"
ok "cursor pagination present"

# idempotency
code1=$(curl -sS -o /tmp/i1 -w '%{http_code}' -X POST -H 'Content-Type: application/json' -H 'Idempotency-Key: fx-1' -d '{"runs":4}' "$BASE/matches/m_seed/balls")
code2=$(curl -sS -o /tmp/i2 -w '%{http_code}' -X POST -H 'Content-Type: application/json' -H 'Idempotency-Key: fx-1' -d '{"runs":4}' "$BASE/matches/m_seed/balls")
cmp -s /tmp/i1 /tmp/i2 || fail "idempotent replay bodies differ"
ok "idempotent replay"

# etag
hdr=$(mktemp)
curl -sS -D "$hdr" -o /tmp/m "$BASE/matches/m_seed" >/dev/null
etag=$(awk 'tolower($1)=="etag:"{sub(/^[^:]*:[[:space:]]*/,""); gsub(/[\r"]/,""); print; exit}' "$hdr")
[[ -n "$etag" ]] || fail "GET match missing ETag"
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X PATCH -H 'Content-Type: application/json' -H "If-Match: stale" -d '{"venue":"Nope"}' "$BASE/matches/m_seed")
[[ "$code" == 412 ]] || fail "stale If-Match should 412 got $code"
ok "etag / if-match"

# v2 balls_bowled
body=$(curl -sS "$BASE/v2/scorecard/m_seed")
echo "$body" | grep -q '"balls_bowled"[[:space:]]*:[[:space:]]*87' || fail "v2 should expose balls_bowled 87, got $body"
ok "v2 balls_bowled"

echo "FantasyXI checklist green"
exit 0
'''
    write(lab / "runner/fantasy_checklist.sh", checklist, exe=True)

    verify = (
        "#!/usr/bin/env bash\nset -u\n"
        + start("partner-api")
        + r'''
echo "RUN fantasy_checklist"
if bash "$ROOT/fantasy_checklist.sh" "$BASE"; then pass_case fantasy_checklist; else fail_case fantasy_checklist; fi
'''
        + END
    )
    makefile(lab)
    write(lab / "runner/verify.sh", verify, exe=True)
    write(
        lab / "setup.sh",
        """#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
ensure_language_toolchain; fresh_yards; write_language_marker
plant_variant partner-api partner-api
ok "api-15 planted"
""",
        exe=True,
    )
    write(
        lab / "grade.sh",
        """#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
pass "use code-lab Submit (runner/verify.sh)"
""",
        exe=True,
    )
    write(
        lab / "solution/README.md",
        """# Solution — FantasyXI checklist

Fix partner-api regressions: truthful statuses + problem details, 201+Location, cursor paging, Idempotency-Key, ETag/If-Match 412, v2 `balls_bowled`.
""",
    )
    write(lab / "solution/python/README.md", "Work through fantasy_checklist.sh failures top to bottom.\n")
    write(lab / "solution/go/README.md", "Port the Python partner-api fixes; checklist is language-agnostic HTTP.\n")
    pack(
        id="api-15-fantasyxi-api-review",
        number=654,
        title="Capstone: FantasyXI API Review",
        difficulty="L2",
        tags=["http-apis", "l2", "capstone", "partner-api", "22yards", "chapter-realtime-capstone", "code-lab"],
        entryFile="partner-api/main.py",
        idLabel="15",
        overview="FantasyXI's partner checklist is red; fix the planted partner-api until it exits 0.",
        brief="Make the FantasyXI integration checklist green.",
        hints=[
            "Run through status codes first, then Location, then paging/idempotency/ETag/v2.",
            "Do not edit the checklist — fix partner-api.",
            "Unknown match and bad runs must not look like success.",
        ],
        solution="# Solution\n\nRepair each planted regression until fantasy_checklist.sh exits 0.\n",
        description="""**SITUATION:**

FantasyXI goes live next week against **22 Yards**' public partner API. Their integration checklist came back covered in red: creates that look like success when the match is missing, no `Location` on fixture create, offset paging that duplicates under inserts, fours counted twice on retry, silent last-write-wins on venue edits, and v2 scorecards that still ship float `overs`.

Jordan dropped a broken `partner-api` on your desk — not a greenfield rewrite. It is a façade with planted regressions spanning the HTTP track. Your job is to make `fantasy_checklist` exit **0** without weakening the checks.

**YOUR TASK:**

1. Exercise the partner surface (matches, balls, list paging, conditional patch, v2 scorecard) until you understand the failures.
2. Fix status codes, `Location`, error shape, cursor pagination, idempotent ball create, ETag/`If-Match`, and v2 `balls_bowled`.
3. Do not edit the checklist harness — change `partner-api` only.
4. **Submit** when the checklist is green.
""",
    )
    print("api-15")


def fix_scripts() -> None:
    for p in HTTP.glob("api-1{3,4,5}*/runner/verify.sh"):
        t = p.read_text()
        n = re.sub(r"2>&1 &; else", "2>&1 &\nelse", t)
        n = re.sub(r"2>&1 &; fi", "2>&1 &\nfi", n)
        p.write_text(n)


if __name__ == "__main__":
    api13()
    api14()
    api15()
    fix_scripts()
    print("done")
