#!/usr/bin/env python3
"""Generate HTTP & APIs Chapter 2 labs api-07…09."""
from __future__ import annotations

import json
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


def thin(lab: Path, plant: str) -> None:
    write(
        lab / "setup.sh",
        f"""#!/usr/bin/env bash
source "$(dirname "${{BASH_SOURCE[0]}}")/../_lib/lab.sh"
ensure_language_toolchain; fresh_yards; write_language_marker
plant_variant {plant} {plant}
ok "{lab.name} planted"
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


def pack(**kwargs) -> None:
    body = {
        "finalized": False,
        "category": "http-apis",
        "sandboxType": "code-lab",
        "play": {"domainId": "software-engineer", "panelId": "http-apis"},
        "platformSpec": {
            "languages": ["python", "go"],
            "defaultLanguage": "python",
            "codeLab": {"verify": ["make test"], "entryFile": "README.md"},
        },
        "visibleTo": "admin",
        "tokens": 5,
    }
    body.update(kwargs)
    write(PACKS / f"{kwargs['id']}.json", json.dumps(body, indent=2) + "\n")


def api07() -> None:
    lab = HTTP / "api-07-the-four-counted-twice"
    write(
        lab / "README.md",
        """# The Four Counted Twice

Retries on patchy Wi-Fi double-inserted a four. Honour `Idempotency-Key` on `POST /matches/{id}/balls`.

## Rules

- Missing key → 400/422
- Same key + same body → replay first response, one row
- Same key + different body → 409
- Different keys → two rows

Match: `m_local_t20`. Edit, then **Submit**.
""",
    )
    store = {"matches": {"m_local_t20": {"id": "m_local_t20", "status": "live", "balls": []}}}
    write(
        lab / "variants/python/scoring-service/main.py",
        r'''#!/usr/bin/env python3
"""Always inserts — add Idempotency-Key handling."""
from __future__ import annotations
import json, os, uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

PORT = int(os.environ.get("SCORING_PORT", "8080"))
STORE_PATH = Path(os.environ.get("STORE_PATH", "data/store.json"))

def load_store():
    return json.loads(STORE_PATH.read_text())

def save_store(store):
    STORE_PATH.write_text(json.dumps(store, indent=2) + "\n")

class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def log_message(self, fmt, *args):
        __import__("sys").stderr.write("%s - %s\n" % (self.address_string(), fmt % args))
    def _send(self, status, body):
        raw = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)
    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/health":
            return self._send(200, {"ok": True})
        parts = path.strip("/").split("/")
        if len(parts) == 3 and parts[0] == "matches" and parts[2] == "balls":
            m = load_store()["matches"].get(parts[1])
            if not m:
                return self._send(404, {"error": "missing"})
            return self._send(200, {"balls": m.get("balls", [])})
        self._send(404, {"error": "missing"})
    def do_POST(self):
        parts = urlparse(self.path).path.strip("/").split("/")
        if not (len(parts) == 3 and parts[0] == "matches" and parts[2] == "balls"):
            return self._send(404, {"error": "missing"})
        # Broken: ignores Idempotency-Key entirely.
        n = int(self.headers.get("Content-Length") or 0)
        payload = json.loads(self.rfile.read(n).decode() or "{}")
        store = load_store()
        match = store["matches"].get(parts[1])
        if not match:
            return self._send(404, {"error": "missing"})
        runs = payload.get("runs")
        if not isinstance(runs, int) or runs < 0 or runs > 6:
            return self._send(422, {"error": "runs"})
        ball = {"id": "b_" + uuid.uuid4().hex[:8], "runs": runs}
        match.setdefault("balls", []).append(ball)
        save_store(store)
        self._send(201, {"ball": ball})

if __name__ == "__main__":
    print(f"scoring-service listening on 127.0.0.1:{PORT}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
''',
        exe=True,
    )
    write(
        lab / "variants/go/scoring-service/main.go",
        r'''package main
import ("crypto/rand"; "encoding/json"; "fmt"; "io"; "net/http"; "os"; "strings"; "sync")
type ball struct{ ID string `json:"id"`; Runs int `json:"runs"` }
type match struct{ ID, Status string; Balls []ball `json:"balls"` }
type store struct{ Matches map[string]*match `json:"matches"` }
var storePath string; var mu sync.Mutex
func load() (*store, error) { b,e:=os.ReadFile(storePath); if e!=nil{return nil,e}; var s store; _=json.Unmarshal(b,&s); if s.Matches==nil{s.Matches=map[string]*match{}}; return &s,nil }
func save(s *store) error { b,_:=json.MarshalIndent(s,"","  "); return os.WriteFile(storePath, append(b,'\n'), 0644) }
func send(w http.ResponseWriter, status int, body any) { raw,_:=json.Marshal(body); w.Header().Set("Content-Type","application/json"); w.WriteHeader(status); _,_=w.Write(raw) }
func main(){
  port:=os.Getenv("SCORING_PORT"); if port==""{port="8080"}
  storePath=os.Getenv("STORE_PATH"); if storePath==""{storePath="data/store.json"}
  mux:=http.NewServeMux()
  mux.HandleFunc("/health", func(w http.ResponseWriter,r *http.Request){ send(w,200,map[string]any{"ok":true}) })
  mux.HandleFunc("/matches/", func(w http.ResponseWriter,r *http.Request){
    parts:=strings.Split(strings.Trim(r.URL.Path,"/"),"/")
    if len(parts)!=3 || parts[0]!="matches" || parts[2]!="balls" { send(w,404,map[string]any{"error":"missing"}); return }
    mu.Lock(); defer mu.Unlock(); s,_:=load(); m:=s.Matches[parts[1]]
    if r.Method==http.MethodGet {
      if m==nil { send(w,404,map[string]any{"error":"missing"}); return }
      send(w,200,map[string]any{"balls":m.Balls}); return
    }
    if r.Method!=http.MethodPost { send(w,405,map[string]any{"error":"method"}); return }
    raw,_:=io.ReadAll(io.LimitReader(r.Body,1<<20)); var payload map[string]any; _=json.Unmarshal(raw,&payload)
    if m==nil { send(w,404,map[string]any{"error":"missing"}); return }
    runsVal,ok:=payload["runs"].(float64); runs:=int(runsVal)
    if !ok || float64(runs)!=runsVal || runs<0 || runs>6 { send(w,422,map[string]any{"error":"runs"}); return }
    var b5 [4]byte; _,_=rand.Read(b5[:]); b:=ball{ID:fmt.Sprintf("b_%x",b5[:]), Runs:runs}
    m.Balls=append(m.Balls,b); _=save(s); send(w,201,map[string]any{"ball":b})
  })
  fmt.Printf("scoring-service listening on 127.0.0.1:%s\n", port)
  _=http.ListenAndServe("127.0.0.1:"+port, mux)
}
''',
    )
    write(lab / "variants/go/scoring-service/go.mod", "module scoring-service\n\ngo 1.22\n")
    for lang in ("python", "go"):
        write(lab / f"variants/{lang}/scoring-service/data/store.json", json.dumps(store, indent=2) + "\n")
    verify = (
        "#!/usr/bin/env bash\nset -u\n"
        + start("scoring-service")
        + r'''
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
if [[ "$LANG" == go ]] && command -v go >/dev/null 2>&1; then nohup go run . >"$ROOT/svc.out" 2>&1 &; else nohup python3 main.py >"$ROOT/svc.out" 2>&1 &; fi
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
'''
        + END
    )
    verify = verify.replace(
        'else nohup python3 main.py >"$ROOT/svc.out" 2>&1 &; fi',
        'else nohup python3 main.py >"$ROOT/svc.out" 2>&1 &\nfi',
    )
    makefile(lab)
    write(lab / "runner/verify.sh", verify, exe=True)
    thin(lab, "scoring-service")
    write(lab / "solution/README.md", "Require Idempotency-Key; store status+body fingerprint per key; replay or 409.\n")
    write(lab / "solution/python/README.md", "Keep an in-memory/dict map key -> {body_hash, status, response}.\n")
    write(lab / "solution/go/README.md", "Same map keyed by Idempotency-Key scoped to match id.\n")
    pack(
        id="api-07-the-four-counted-twice",
        number=646,
        title="The Four Counted Twice",
        difficulty="L2",
        tags=["http-apis", "l2", "idempotency", "22yards", "chapter-rest-resource-design", "code-lab"],
        description="**SITUATION:**\n\nOn patchy Wi-Fi the scorer retries `POST /balls` and a four was stored twice.\n\n**YOUR TASK:**\n\n1. Require `Idempotency-Key`.\n2. Replay same key+body without a second row.\n3. Same key + different body → **409**.\n4. **Submit**.\n",
        problemStatement={
            "hints": ["Store the first response for the key.", "Hash or compare the request body for conflicts."],
            "overview": "Idempotency-Key on ball create.",
            "brief": "Stop double inserts with Idempotency-Key.",
            "solution": "# Solution\n\nHonour Idempotency-Key with replay and 409 on body mismatch.\n",
            "idLabel": "07",
            "theory": "",
        },
    )
    print("api-07")


def api08() -> None:
    lab = HTTP / "api-08-two-organisers-one-fixture"
    write(
        lab / "README.md",
        """# Two Organisers, One Fixture

Last-write-wins wiped a venue change. Add optimistic concurrency with `ETag` / `If-Match`.

## Rules

- GET and successful PATCH return `ETag`
- PATCH without `If-Match` → **428**
- Stale `If-Match` → **412** (no write)
- Matching tag → apply patch, rotate ETag

Match: `m_seed`. Edit, then **Submit**.
""",
    )
    store = {
        "matches": {
            "m_seed": {
                "id": "m_seed",
                "venue": "Chepauk",
                "scheduled_at": "2026-12-10T09:30:00Z",
                "status": "scheduled",
                "version": 1,
            }
        }
    }
    write(
        lab / "variants/python/match-service/main.py",
        r'''#!/usr/bin/env python3
"""No ETag — last write wins. Add If-Match."""
from __future__ import annotations
import json, os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

PORT = int(os.environ.get("MATCH_PORT", os.environ.get("SCORING_PORT", "8080")))
STORE_PATH = Path(os.environ.get("STORE_PATH", "data/store.json"))

def load_store():
    return json.loads(STORE_PATH.read_text())

def save_store(store):
    STORE_PATH.write_text(json.dumps(store, indent=2) + "\n")

class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def log_message(self, fmt, *args):
        __import__("sys").stderr.write("%s - %s\n" % (self.address_string(), fmt % args))
    def _send(self, status, body, headers=None):
        raw = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        if headers:
            for k, v in headers.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(raw)
    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/health":
            return self._send(200, {"ok": True})
        parts = path.strip("/").split("/")
        if len(parts) == 2 and parts[0] == "matches":
            m = load_store()["matches"].get(parts[1])
            if not m:
                return self._send(404, {"error": "missing"})
            # Broken: no ETag
            return self._send(200, {k: v for k, v in m.items() if k != "version"})
        self._send(404, {"error": "missing"})
    def do_PATCH(self):
        parts = urlparse(self.path).path.strip("/").split("/")
        if not (len(parts) == 2 and parts[0] == "matches"):
            return self._send(404, {"error": "missing"})
        n = int(self.headers.get("Content-Length") or 0)
        payload = json.loads(self.rfile.read(n).decode() or "{}")
        store = load_store()
        m = store["matches"].get(parts[1])
        if not m:
            return self._send(404, {"error": "missing"})
        # Broken: always overwrites, ignores If-Match
        if "venue" in payload:
            m["venue"] = payload["venue"]
        if "scheduled_at" in payload:
            m["scheduled_at"] = payload["scheduled_at"]
        m["version"] = int(m.get("version") or 1) + 1
        save_store(store)
        self._send(200, {k: v for k, v in m.items() if k != "version"})

if __name__ == "__main__":
    print(f"match-service listening on 127.0.0.1:{PORT}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
''',
        exe=True,
    )
    write(
        lab / "variants/go/match-service/main.go",
        r'''package main
import ("encoding/json"; "fmt"; "io"; "net/http"; "os"; "strings"; "sync")
type store struct{ Matches map[string]map[string]any `json:"matches"` }
var storePath string; var mu sync.Mutex
func load() (*store, error) { b,e:=os.ReadFile(storePath); if e!=nil{return nil,e}; var s store; _=json.Unmarshal(b,&s); if s.Matches==nil{s.Matches=map[string]map[string]any{}}; return &s,nil }
func save(s *store) error { b,_:=json.MarshalIndent(s,"","  "); return os.WriteFile(storePath, append(b,'\n'), 0644) }
func public(m map[string]any) map[string]any { out:=map[string]any{}; for k,v:=range m { if k!="version" { out[k]=v } }; return out }
func send(w http.ResponseWriter, status int, body any, hdr map[string]string) {
  raw,_:=json.Marshal(body); w.Header().Set("Content-Type","application/json")
  for k,v:=range hdr { w.Header().Set(k,v) }; w.WriteHeader(status); _,_=w.Write(raw)
}
func main(){
  port:=os.Getenv("MATCH_PORT"); if port==""{port=os.Getenv("SCORING_PORT")}; if port==""{port="8080"}
  storePath=os.Getenv("STORE_PATH"); if storePath==""{storePath="data/store.json"}
  mux:=http.NewServeMux()
  mux.HandleFunc("/health", func(w http.ResponseWriter,r *http.Request){ send(w,200,map[string]any{"ok":true},nil) })
  mux.HandleFunc("/matches/", func(w http.ResponseWriter,r *http.Request){
    id:=strings.Trim(strings.TrimPrefix(r.URL.Path,"/matches/"),"/")
    if id=="" || strings.Contains(id,"/") { send(w,404,map[string]any{"error":"missing"},nil); return }
    mu.Lock(); defer mu.Unlock(); s,_:=load(); m:=s.Matches[id]
    if r.Method==http.MethodGet {
      if m==nil { send(w,404,map[string]any{"error":"missing"},nil); return }
      send(w,200,public(m),nil); return
    }
    if r.Method!=http.MethodPatch { send(w,405,map[string]any{"error":"method"},nil); return }
    raw,_:=io.ReadAll(io.LimitReader(r.Body,1<<20)); var payload map[string]any; _=json.Unmarshal(raw,&payload)
    if m==nil { send(w,404,map[string]any{"error":"missing"},nil); return }
    if v,ok:=payload["venue"].(string); ok { m["venue"]=v }
    if v,ok:=payload["scheduled_at"].(string); ok { m["scheduled_at"]=v }
    ver:=1; if x,ok:=m["version"].(float64); ok { ver=int(x) }
    m["version"]=ver+1; _=save(s); send(w,200,public(m),nil)
  })
  fmt.Printf("match-service listening on 127.0.0.1:%s\n", port)
  _=http.ListenAndServe("127.0.0.1:"+port, mux)
}
''',
    )
    write(lab / "variants/go/match-service/go.mod", "module match-service\n\ngo 1.22\n")
    for lang in ("python", "go"):
        write(lab / f"variants/{lang}/match-service/data/store.json", json.dumps(store, indent=2) + "\n")
    verify = (
        "#!/usr/bin/env bash\nset -u\n"
        + start("match-service").replace('SVC="$ROOT/scoring-service"', 'SVC="$ROOT/match-service"').replace("Starting scoring-service", "Starting match-service")
        + r'''
# ensure match-service path
SVC="$ROOT/match-service"
export STORE_PATH="$SVC/data/store.json"

echo "RUN get_etag"
hdr=$(mktemp)
code=$(curl -sS -D "$hdr" -o /tmp/b -w '%{http_code}' "$BASE/matches/m_seed" || echo 000)
etag=$(awk 'tolower($1)=="etag:"{print $2}' "$hdr"|tr -d '\r"'|head -n1)
[[ "$code" == 200 && -n "$etag" ]] && pass_case get_etag || fail_case get_etag

echo "RUN patch_requires_if_match"
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X PATCH -H 'Content-Type: application/json' -d '{"venue":"A"}' "$BASE/matches/m_seed" || echo 000)
[[ "$code" == 428 || "$code" == 400 ]] && pass_case patch_requires_if_match || fail_case patch_requires_if_match

echo "RUN stale_412"
# refresh etag
hdr=$(mktemp)
curl -sS -D "$hdr" -o /tmp/b "$BASE/matches/m_seed" >/dev/null
etag=$(awk 'tolower($1)=="etag:"{print $2}' "$hdr"|tr -d '\r"'|head -n1)
# apply with good tag
curl -sS -o /tmp/b -X PATCH -H 'Content-Type: application/json' -H "If-Match: $etag" -d '{"venue":"B"}' "$BASE/matches/m_seed" >/dev/null
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X PATCH -H 'Content-Type: application/json' -H "If-Match: $etag" -d '{"venue":"C"}' "$BASE/matches/m_seed" || echo 000)
venue=$(python3 -c 'import json; print(json.load(open("/tmp/get.json")).get("venue",""))' 2>/dev/null || true)
curl -sS -o /tmp/get.json "$BASE/matches/m_seed" >/dev/null
venue=$(python3 -c 'import json; print(json.load(open("/tmp/get.json")).get("venue",""))')
[[ "$code" == 412 && "$venue" == "B" ]] && pass_case stale_412 || fail_case stale_412

echo "RUN fresh_patch"
hdr=$(mktemp)
curl -sS -D "$hdr" -o /tmp/b "$BASE/matches/m_seed" >/dev/null
etag=$(awk 'tolower($1)=="etag:"{print $2}' "$hdr"|tr -d '\r"'|head -n1)
hdr2=$(mktemp)
code=$(curl -sS -D "$hdr2" -o /tmp/b -w '%{http_code}' -X PATCH -H 'Content-Type: application/json' -H "If-Match: $etag" -d '{"venue":"Final"}' "$BASE/matches/m_seed" || echo 000)
etag2=$(awk 'tolower($1)=="etag:"{print $2}' "$hdr2"|tr -d '\r"'|head -n1)
[[ "$code" == 200 && -n "$etag2" && "$etag2" != "$etag" ]] && pass_case fresh_patch || fail_case fresh_patch
'''
        + END
    )
    # fix SVC path in start - the replace above is fragile. Rewrite start for match-service properly.
    verify = (
        "#!/usr/bin/env bash\nset -u\n"
        + START.replace("SERVICE", "match-service")
        + r'''
echo "RUN get_etag"
hdr=$(mktemp)
code=$(curl -sS -D "$hdr" -o /tmp/b -w '%{http_code}' "$BASE/matches/m_seed" || echo 000)
etag=$(awk 'tolower($1)=="etag:"{sub(/^[^:]*:[[:space:]]*/,""); gsub(/[\r"]/,""); print; exit}' "$hdr")
[[ "$code" == 200 && -n "$etag" ]] && pass_case get_etag || fail_case get_etag

echo "RUN patch_requires_if_match"
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X PATCH -H 'Content-Type: application/json' -d '{"venue":"A"}' "$BASE/matches/m_seed" || echo 000)
[[ "$code" == 428 || "$code" == 400 ]] && pass_case patch_requires_if_match || fail_case patch_requires_if_match

echo "RUN stale_412"
hdr=$(mktemp)
curl -sS -D "$hdr" -o /tmp/b "$BASE/matches/m_seed" >/dev/null
etag=$(awk 'tolower($1)=="etag:"{sub(/^[^:]*:[[:space:]]*/,""); gsub(/[\r"]/,""); print; exit}' "$hdr")
curl -sS -o /tmp/b -X PATCH -H 'Content-Type: application/json' -H "If-Match: $etag" -d '{"venue":"B"}' "$BASE/matches/m_seed" >/dev/null
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X PATCH -H 'Content-Type: application/json' -H "If-Match: $etag" -d '{"venue":"C"}' "$BASE/matches/m_seed" || echo 000)
curl -sS -o /tmp/get.json "$BASE/matches/m_seed" >/dev/null
venue=$(python3 -c 'import json; print(json.load(open("/tmp/get.json")).get("venue",""))')
[[ "$code" == 412 && "$venue" == "B" ]] && pass_case stale_412 || fail_case stale_412

echo "RUN fresh_patch"
hdr=$(mktemp)
curl -sS -D "$hdr" -o /tmp/b "$BASE/matches/m_seed" >/dev/null
etag=$(awk 'tolower($1)=="etag:"{sub(/^[^:]*:[[:space:]]*/,""); gsub(/[\r"]/,""); print; exit}' "$hdr")
hdr2=$(mktemp)
code=$(curl -sS -D "$hdr2" -o /tmp/b -w '%{http_code}' -X PATCH -H 'Content-Type: application/json' -H "If-Match: $etag" -d '{"venue":"Final"}' "$BASE/matches/m_seed" || echo 000)
etag2=$(awk 'tolower($1)=="etag:"{sub(/^[^:]*:[[:space:]]*/,""); gsub(/[\r"]/,""); print; exit}' "$hdr2")
[[ "$code" == 200 && -n "$etag2" && "$etag2" != "$etag" ]] && pass_case fresh_patch || fail_case fresh_patch
'''
        + END
    )
    makefile(lab)
    write(lab / "runner/verify.sh", verify, exe=True)
    thin(lab, "match-service")
    write(lab / "solution/README.md", "Derive ETag from version; require If-Match; 412 on mismatch; bump version on success.\n")
    write(lab / "solution/python/README.md", "ETag: W/\"{version}\" or \"{version}\".\n")
    write(lab / "solution/go/README.md", "Same ETag rules as Python.\n")
    pack(
        id="api-08-two-organisers-one-fixture",
        number=647,
        title="Two Organisers, One Fixture",
        difficulty="L2",
        tags=["http-apis", "l2", "etag", "concurrency", "22yards", "chapter-rest-resource-design", "code-lab"],
        description="**SITUATION:**\n\nTwo organisers save the same fixture; last write wins.\n\n**YOUR TASK:**\n\n1. GET/PATCH return `ETag`.\n2. PATCH without `If-Match` → **428**.\n3. Stale tag → **412**.\n4. **Submit**.\n",
        problemStatement={
            "hints": ["Prefer 428 when If-Match is missing.", "Rotate ETag after a successful patch."],
            "overview": "Optimistic locking with ETag/If-Match.",
            "brief": "Add ETag concurrency to match PATCH.",
            "solution": "# Solution\n\nETag + If-Match with 428/412.\n",
            "idLabel": "08",
            "theory": "",
        },
    )
    print("api-08")


def api09() -> None:
    lab = HTTP / "api-09-overs-is-not-a-number"
    write(
        lab / "README.md",
        """# `overs: 14.3` Is Not a Number

v1 exposes float `overs`. v2 must expose integer `balls_bowled` (and over/ball). Keep v1 working with deprecation headers.

## Versioning

Use path `/v1/...` and `/v2/...` **or** an `API-Version` header — pick one style.

Planted state: 87 legal balls → cricket 14.3.

Edit, then **Submit**.
""",
    )
    store = {"match": {"id": "m_local_t20", "balls_bowled": 87}}
    write(
        lab / "variants/python/scorecard-service/main.py",
        r'''#!/usr/bin/env python3
"""Unversioned float overs — add v1/v2."""
from __future__ import annotations
import json, os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

PORT = int(os.environ.get("SCORECARD_PORT", os.environ.get("SCORING_PORT", "8080")))
STORE_PATH = Path(os.environ.get("STORE_PATH", "data/store.json"))

def load():
    return json.loads(STORE_PATH.read_text())

class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def log_message(self, fmt, *args):
        __import__("sys").stderr.write("%s - %s\n" % (self.address_string(), fmt % args))
    def _send(self, status, body, headers=None):
        raw = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        if headers:
            for k, v in headers.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(raw)
    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/health":
            return self._send(200, {"ok": True})
        # Broken: single unversioned float
        if path in ("/scorecard/m_local_t20", "/matches/m_local_t20/scorecard"):
            balls = int(load()["match"]["balls_bowled"])
            overs = balls // 6 + (balls % 6) / 10.0
            return self._send(200, {"match_id": "m_local_t20", "overs": overs})
        self._send(404, {"error": "missing"})

if __name__ == "__main__":
    print(f"scorecard-service listening on 127.0.0.1:{PORT}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
''',
        exe=True,
    )
    write(
        lab / "variants/go/scorecard-service/main.go",
        r'''package main
import ("encoding/json"; "fmt"; "net/http"; "os")
func send(w http.ResponseWriter, status int, body any, hdr map[string]string) {
  raw,_:=json.Marshal(body); w.Header().Set("Content-Type","application/json")
  for k,v:=range hdr { w.Header().Set(k,v) }; w.WriteHeader(status); _,_=w.Write(raw)
}
func main(){
  port:=os.Getenv("SCORECARD_PORT"); if port==""{port=os.Getenv("SCORING_PORT")}; if port==""{port="8080"}
  storePath:=os.Getenv("STORE_PATH"); if storePath==""{storePath="data/store.json"}
  mux:=http.NewServeMux()
  mux.HandleFunc("/health", func(w http.ResponseWriter,r *http.Request){ send(w,200,map[string]any{"ok":true},nil) })
  mux.HandleFunc("/scorecard/m_local_t20", func(w http.ResponseWriter,r *http.Request){
    b,_:=os.ReadFile(storePath); var d map[string]any; _=json.Unmarshal(b,&d)
    balls:=int(d["match"].(map[string]any)["balls_bowled"].(float64))
    overs:=float64(balls/6) + float64(balls%6)/10.0
    send(w,200,map[string]any{"match_id":"m_local_t20","overs":overs},nil)
  })
  fmt.Printf("scorecard-service listening on 127.0.0.1:%s\n", port)
  _=http.ListenAndServe("127.0.0.1:"+port, mux)
}
''',
    )
    write(lab / "variants/go/scorecard-service/go.mod", "module scorecard-service\n\ngo 1.22\n")
    for lang in ("python", "go"):
        write(lab / f"variants/{lang}/scorecard-service/data/store.json", json.dumps(store, indent=2) + "\n")
    verify = (
        "#!/usr/bin/env bash\nset -u\n"
        + START.replace("SERVICE", "scorecard-service")
        + r'''
echo "RUN v1_overs_and_deprecation"
hdr=$(mktemp)
# accept either /v1/scorecard/m_local_t20 or API-Version: 1 on legacy path
code=$(curl -sS -D "$hdr" -o /tmp/b -w '%{http_code}' "$BASE/v1/scorecard/m_local_t20" || echo 000)
if [[ "$code" == 000 || "$code" == 404 ]]; then
  code=$(curl -sS -D "$hdr" -o /tmp/b -w '%{http_code}' -H 'API-Version: 1' "$BASE/scorecard/m_local_t20" || echo 000)
fi
dep=$(awk 'tolower($1)=="deprecation:"{print $0}' "$hdr"|head -n1)
sunset=$(awk 'tolower($1)=="sunset:"{print $0}' "$hdr"|head -n1)
link=$(awk 'tolower($1)=="link:"{print $0}' "$hdr"|head -n1)
has_dep=0; [[ -n "$dep" || -n "$sunset" || -n "$link" ]] && has_dep=1
overs=$(python3 -c 'import json; d=json.load(open("/tmp/b")); print(d.get("overs",""))' 2>/dev/null || true)
if [[ "$code" == 200 && "$has_dep" == 1 && -n "$overs" ]]; then pass_case v1_overs_and_deprecation; else fail_case v1_overs_and_deprecation; fi

echo "RUN v2_balls_bowled"
hdr=$(mktemp)
code=$(curl -sS -D "$hdr" -o /tmp/b -w '%{http_code}' "$BASE/v2/scorecard/m_local_t20" || echo 000)
if [[ "$code" == 000 || "$code" == 404 ]]; then
  code=$(curl -sS -D "$hdr" -o /tmp/b -w '%{http_code}' -H 'API-Version: 2' "$BASE/scorecard/m_local_t20" || echo 000)
fi
bb=$(python3 -c 'import json; d=json.load(open("/tmp/b")); print(d.get("balls_bowled",""))' 2>/dev/null || true)
ov=$(python3 -c 'import json; d=json.load(open("/tmp/b")); print(d.get("over","")); print(d.get("ball_in_over",""))' 2>/dev/null || true)
if [[ "$code" == 200 && "$bb" == 87 ]]; then pass_case v2_balls_bowled; else fail_case v2_balls_bowled; echo "code=$code bb=$bb"; fi

echo "RUN unknown_version"
code=$(curl -sS -o /tmp/b -w '%{http_code}' "$BASE/v9/scorecard/m_local_t20" || echo 000)
if [[ "$code" == 000 || "$code" == 404 ]]; then
  code=$(curl -sS -o /tmp/b -w '%{http_code}' -H 'API-Version: 9' "$BASE/scorecard/m_local_t20" || echo 000)
fi
[[ "$code" == 400 || "$code" == 404 ]] && pass_case unknown_version || fail_case unknown_version
'''
        + END
    )
    makefile(lab)
    write(lab / "runner/verify.sh", verify, exe=True)
    thin(lab, "scorecard-service")
    write(lab / "solution/README.md", "Serve /v1 with overs + Deprecation headers; /v2 with balls_bowled and over/ball_in_over integers.\n")
    write(lab / "solution/python/README.md", "balls 87 → over 14, ball_in_over 3.\n")
    write(lab / "solution/go/README.md", "Same encoding as Python.\n")
    pack(
        id="api-09-overs-is-not-a-number",
        number=648,
        title="overs: 14.3 Is Not a Number",
        difficulty="L2",
        tags=["http-apis", "l2", "versioning", "22yards", "chapter-rest-resource-design", "code-lab"],
        description="**SITUATION:**\n\nv1 exposes `overs` as a float and scorer math breaks. Ship v2 with `balls_bowled` while keeping v1 deprecated but alive.\n\n**YOUR TASK:**\n\n1. Version via `/v1`/`/v2` or `API-Version`.\n2. v1 returns overs + deprecation headers.\n3. v2 returns integer `balls_bowled` (and over/ball).\n4. Unknown version → **400/404**.\n5. **Submit**.\n",
        problemStatement={
            "hints": ["87 legal balls = 14 overs + 3 balls.", "Deprecation, Sunset, or Link header on v1."],
            "overview": "Version the scorecard; deprecate float overs.",
            "brief": "Add v1/v2 scorecard representations.",
            "solution": "# Solution\n\nv1 deprecated overs; v2 balls_bowled.\n",
            "idLabel": "09",
            "theory": "",
        },
    )
    print("api-09")


if __name__ == "__main__":
    api07()
    api08()
    api09()
