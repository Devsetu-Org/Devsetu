#!/usr/bin/env python3
"""Generate HTTP & APIs Chapter 2 lab packs (api-04…09)."""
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
        path.chmod(path.stat().st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)


def makefile(lab: Path) -> None:
    write(lab / "runner" / "Makefile", ".PHONY: test\ntest:\n\tbash ./verify.sh\n")


def start_bp(svc: str, port_env: str = "SCORING_PORT") -> str:
    return f"""PORT="${{{port_env}:-${{SCORING_PORT:-8080}}}}"
BASE="http://127.0.0.1:${{PORT}}"
ROOT="$(cd "$(dirname "$0")" && pwd)"
SVC="$ROOT/{svc}"
export {port_env}="$PORT"
export STORE_PATH="${{STORE_PATH:-$SVC/data/store.json}}"
fail_case(){{ echo "FAIL $1"; FAILED=1; }}
pass_case(){{ echo "PASS $1"; }}
echo "PHASE wait"; echo "Waiting for resources… (runner ready)"
echo "PHASE preexec"; echo "Starting {svc}…"
[[ -f "$SVC/main.py" || -f "$SVC/main.go" ]] || {{ echo "FAIL service_present"; exit 1; }}
fuser -k "${{PORT}}/tcp" 2>/dev/null || true; sleep 0.2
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
if [[ "$ok" != 1 ]]; then
  echo "FAIL service_health"
  tail -n 50 "$ROOT/svc.out" 2>/dev/null || true
  exit 1
fi
echo "PASS service_health"
echo "PHASE exec"
FAILED=0
"""


END_BP = """echo "PHASE postexec"
if [[ -f "$ROOT/svc.pid" ]]; then kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true; fi
fuser -k "${PORT}/tcp" 2>/dev/null || true
echo "PHASE check"
if [[ "$FAILED" -ne 0 ]]; then echo "Run failed."; exit 1; fi
echo "Run succeeded."
exit 0
"""


def pack(
    *,
    id: str,
    number: int,
    title: str,
    description: str,
    difficulty: str,
    tags: list[str],
    overview: str,
    brief: str,
    hints: list[str],
    id_label: str,
) -> None:
    write(
        PACKS / f"{id}.json",
        json.dumps(
            {
                "id": id,
                "number": number,
                "finalized": False,
                "title": title,
                "description": description,
                "difficulty": difficulty,
                "tags": tags,
                "category": "http-apis",
                "sandboxType": "code-lab",
                "play": {"domainId": "software-engineer", "panelId": "http-apis"},
                "problemStatement": {
                    "hints": hints,
                    "overview": overview,
                    "brief": brief,
                    "solution": f"# Solution — {title}\n\nSee solution/README.md.\n\n**Submit** in the editor.\n",
                    "idLabel": id_label,
                    "theory": "",
                },
                "platformSpec": {
                    "languages": ["python", "go"],
                    "defaultLanguage": "python",
                    "codeLab": {"verify": ["make test"], "entryFile": "README.md"},
                },
                "visibleTo": "admin",
                "tokens": 5,
            },
            indent=2,
        )
        + "\n",
    )


def thin_setup_grade(lab: Path, plant: str) -> None:
    write(
        lab / "setup.sh",
        f"""#!/usr/bin/env bash
source "$(dirname "${{BASH_SOURCE[0]}}")/../_lib/lab.sh"
ensure_language_toolchain
fresh_yards
write_language_marker
plant_variant {plant} {plant}
ok "{lab.name} planted ($LAB_LANGUAGE)"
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


def restart_svc_snippet() -> str:
    return """kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true
sleep 0.2
cd "$SVC"
if [[ "$LANG" == go ]] && command -v go >/dev/null 2>&1; then
  nohup go run . >"$ROOT/svc.out" 2>&1 &
else
  nohup python3 main.py >"$ROOT/svc.out" 2>&1 &
fi
echo $! >"$ROOT/svc.pid"
for _ in $(seq 1 40); do curl -sf "$BASE/health" >/dev/null && break; sleep 0.2; done
"""


def gen_api05() -> None:
    lab = HTTP / "api-05-errors-a-scorer-can-act-on"
    write(
        lab / "README.md",
        """# Errors a Scorer Can Act On

Opaque `{"error":"bad"}` responses are not actionable. Return RFC 9457 Problem Details with a stable `code`.

## Layout

- `scoring-service/` — `POST /matches/{id}/balls`
- `m_local_t20` — live, over already complete (6 legal balls)
- `m_finished` — innings finished

Edit, then **Submit**.
""",
    )
    store = {
        "matches": {
            "m_local_t20": {
                "id": "m_local_t20",
                "status": "live",
                "legal_balls_in_over": 6,
                "balls": [{"id": f"b{i}", "runs": 1, "legal": True} for i in range(1, 7)],
            },
            "m_finished": {
                "id": "m_finished",
                "status": "finished",
                "legal_balls_in_over": 0,
                "balls": [],
            },
        }
    }
    py = Path(__file__).with_name("_tpl_api05_main.py")
    # inline python starter
    write(
        lab / "variants/python/scoring-service/main.py",
        r'''#!/usr/bin/env python3
"""22 Yards scoring-service — opaque errors (fix to Problem Details)."""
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
        if urlparse(self.path).path == "/health":
            return self._send(200, {"ok": True})
        self._send(404, {"error": "bad"})
    def do_POST(self):
        parts = urlparse(self.path).path.strip("/").split("/")
        if not (len(parts) == 3 and parts[0] == "matches" and parts[2] == "balls"):
            return self._send(404, {"error": "bad"})
        n = int(self.headers.get("Content-Length") or 0)
        try:
            payload = json.loads(self.rfile.read(n).decode() or "{}")
        except json.JSONDecodeError:
            return self._send(422, {"error": "bad"})
        store = load_store()
        match = store["matches"].get(parts[1])
        if not match:
            return self._send(404, {"error": "bad"})
        if match.get("status") != "live":
            return self._send(422, {"error": "bad"})
        runs = payload.get("runs")
        if not isinstance(runs, int) or runs < 0 or runs > 6:
            return self._send(422, {"error": "bad"})
        legal = not bool(payload.get("is_wide") or payload.get("is_noball"))
        if legal and int(match.get("legal_balls_in_over") or 0) >= 6:
            return self._send(422, {"error": "bad"})
        ball = {"id": "b_" + uuid.uuid4().hex[:8], "runs": runs, "legal": legal}
        match.setdefault("balls", []).append(ball)
        if legal:
            match["legal_balls_in_over"] = int(match.get("legal_balls_in_over") or 0) + 1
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
type ball struct{ ID string `json:"id"`; Runs int `json:"runs"`; Legal bool `json:"legal"` }
type match struct {
  ID string `json:"id"`; Status string `json:"status"`
  LegalBallsInOver int `json:"legal_balls_in_over"`; Balls []ball `json:"balls"`
}
type store struct{ Matches map[string]*match `json:"matches"` }
var storePath string; var mu sync.Mutex
func load() (*store, error) {
  b, e := os.ReadFile(storePath); if e != nil { return nil, e }
  var s store; if e = json.Unmarshal(b, &s); e != nil { return nil, e }
  if s.Matches == nil { s.Matches = map[string]*match{} }; return &s, nil
}
func save(s *store) error { b, _ := json.MarshalIndent(s, "", "  "); return os.WriteFile(storePath, append(b, '\n'), 0644) }
func send(w http.ResponseWriter, status int, body any) {
  raw, _ := json.Marshal(body); w.Header().Set("Content-Type", "application/json"); w.WriteHeader(status); _, _ = w.Write(raw)
}
func main() {
  port := os.Getenv("SCORING_PORT"); if port == "" { port = "8080" }
  storePath = os.Getenv("STORE_PATH"); if storePath == "" { storePath = "data/store.json" }
  mux := http.NewServeMux()
  mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) { send(w, 200, map[string]any{"ok": true}) })
  mux.HandleFunc("/matches/", func(w http.ResponseWriter, r *http.Request) {
    if r.Method != http.MethodPost { send(w, 404, map[string]any{"error": "bad"}); return }
    parts := strings.Split(strings.Trim(r.URL.Path, "/"), "/")
    if len(parts) != 3 || parts[0] != "matches" || parts[2] != "balls" { send(w, 404, map[string]any{"error": "bad"}); return }
    raw, _ := io.ReadAll(io.LimitReader(r.Body, 1<<20)); var payload map[string]any
    if json.Unmarshal(raw, &payload) != nil { send(w, 422, map[string]any{"error": "bad"}); return }
    mu.Lock(); defer mu.Unlock(); s, _ := load(); m := s.Matches[parts[1]]
    if m == nil { send(w, 404, map[string]any{"error": "bad"}); return }
    if m.Status != "live" { send(w, 422, map[string]any{"error": "bad"}); return }
    runsVal, ok := payload["runs"].(float64); runs := int(runsVal)
    if !ok || float64(runs) != runsVal || runs < 0 || runs > 6 { send(w, 422, map[string]any{"error": "bad"}); return }
    legal := true
    if v, _ := payload["is_wide"].(bool); v { legal = false }
    if v, _ := payload["is_noball"].(bool); v { legal = false }
    if legal && m.LegalBallsInOver >= 6 { send(w, 422, map[string]any{"error": "bad"}); return }
    var b5 [4]byte; _, _ = rand.Read(b5[:])
    b := ball{ID: fmt.Sprintf("b_%x", b5[:]), Runs: runs, Legal: legal}
    m.Balls = append(m.Balls, b); if legal { m.LegalBallsInOver++ }; _ = save(s)
    send(w, 201, map[string]any{"ball": b})
  })
  fmt.Printf("scoring-service listening on 127.0.0.1:%s\n", port)
  _ = http.ListenAndServe("127.0.0.1:"+port, mux)
}
''',
    )
    write(lab / "variants/go/scoring-service/go.mod", "module scoring-service\n\ngo 1.22\n")
    for lang in ("python", "go"):
        write(lab / f"variants/{lang}/scoring-service/data/store.json", json.dumps(store, indent=2) + "\n")
    verify = (
        "#!/usr/bin/env bash\nset -u\n"
        + start_bp("scoring-service")
        + """
problem_code(){ python3 -c 'import json; d=json.load(open("/tmp/b")); print(d.get("code",""))' 2>/dev/null || true; }
ctype_is_problem(){ awk 'tolower($1)=="content-type:"{print $2}' "$1" | tr -d '\\r' | head -n1 | grep -qi 'application/problem+json'; }

echo "RUN unknown_match_problem"
hdr=$(mktemp)
code=$(curl -sS -D "$hdr" -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{"runs":1}' "$BASE/matches/m_missing/balls" || echo 000)
c=$(problem_code)
if [[ "$code" == 404 ]] && ctype_is_problem "$hdr" && [[ "$c" == "match_not_found" || "$c" == "unknown_match" ]]; then pass_case unknown_match_problem; else fail_case unknown_match_problem; fi

echo "RUN over_complete_problem"
hdr=$(mktemp)
code=$(curl -sS -D "$hdr" -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{"runs":1}' "$BASE/matches/m_local_t20/balls" || echo 000)
c=$(problem_code)
if [[ "$code" == 422 || "$code" == 409 ]] && ctype_is_problem "$hdr" && [[ "$c" == "over_complete" ]]; then pass_case over_complete_problem; else fail_case over_complete_problem; fi

echo "RUN innings_finished_problem"
hdr=$(mktemp)
code=$(curl -sS -D "$hdr" -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{"runs":1}' "$BASE/matches/m_finished/balls" || echo 000)
c=$(problem_code)
if [[ "$code" == 422 || "$code" == 409 ]] && ctype_is_problem "$hdr" && [[ "$c" == "innings_finished" || "$c" == "match_finished" ]]; then pass_case innings_finished_problem; else fail_case innings_finished_problem; fi

echo "RUN invalid_runs_problem"
"""
        + restart_svc_snippet().replace(
            "kill",
            """python3 - <<'PY'
import json, pathlib, os
p=pathlib.Path(os.environ["STORE_PATH"])
d=json.loads(p.read_text())
d["matches"]["m_open"]={"id":"m_open","status":"live","legal_balls_in_over":0,"balls":[]}
p.write_text(json.dumps(d,indent=2)+"\\n")
PY
kill""",
        )
        + """
hdr=$(mktemp)
code=$(curl -sS -D "$hdr" -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{"runs":99}' "$BASE/matches/m_open/balls" || echo 000)
c=$(problem_code)
if [[ "$code" == 422 || "$code" == 400 ]] && ctype_is_problem "$hdr" && [[ "$c" == "invalid_runs" || "$c" == "runs_out_of_range" ]]; then pass_case invalid_runs_problem; else fail_case invalid_runs_problem; fi

echo "RUN success_still_json"
hdr=$(mktemp)
code=$(curl -sS -D "$hdr" -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{"runs":4}' "$BASE/matches/m_open/balls" || echo 000)
ct=$(awk 'tolower($1)=="content-type:"{print $2}' "$hdr"|tr -d '\\r'|head -n1|cut -d';' -f1)
if [[ "$code" == 201 || "$code" == 200 ]] && [[ "$ct" == "application/json" ]]; then pass_case success_still_json; else fail_case success_still_json; fi
"""
        + END_BP
    )
    makefile(lab)
    write(lab / "runner/verify.sh", verify, exe=True)
    thin_setup_grade(lab, "scoring-service")
    write(lab / "solution/README.md", "Emit `application/problem+json` with type/title/status/detail/code. Success stays JSON.\n")
    write(lab / "solution/python/README.md", "Add a `_problem(status, code, title, detail)` helper.\n")
    write(lab / "solution/go/README.md", "Add a `sendProblem(...)` helper.\n")
    pack(
        id="api-05-errors-a-scorer-can-act-on",
        number=644,
        title="Errors a Scorer Can Act On",
        description="**SITUATION:**\n\nWhen Meena bowls the 7th legal ball in an over, the API returns `{\"error\":\"bad\"}`.\n\nReturn Problem Details so the scorer can act.\n\n**YOUR TASK:**\n\n1. Errors use `Content-Type: application/problem+json`.\n2. Include `type`, `title`, `status`, `detail`, and stable `code`.\n3. Success stays normal JSON.\n4. **Submit**.\n",
        difficulty="L1",
        tags=["http-apis", "l1", "problem-details", "22yards", "chapter-rest-resource-design", "code-lab"],
        overview="Replace opaque errors with RFC 9457 Problem Details.",
        brief="Return problem+json with stable codes.",
        hints=["Expected codes include over_complete, match_not_found/unknown_match, innings_finished, invalid_runs."],
        id_label="05",
    )
    print("api-05")


def gen_api06() -> None:
    lab = HTTP / "api-06-paging-fixtures-that-keep-changing"
    write(
        lab / "README.md",
        """# Paging Fixtures That Keep Changing

Offset pages (`?page=`) drift when organisers insert matches. Switch list to cursor pagination.

## Contract

`GET /leagues/{id}/matches?limit=&cursor=` → `{ "items": [...], "next_cursor": "..." }`

Sort by `scheduled_at`, then `id`. Invalid cursor → 400/422 problem+json.

Edit, then **Submit**.
""",
    )
    # seed many matches
    matches = {}
    for i in range(12):
        mid = f"m_{i:02d}"
        matches[mid] = {
            "id": mid,
            "league_id": "league_chennai_corp",
            "scheduled_at": f"2026-12-{(i//2)+1:02d}T{10+(i%2):02d}:00:00Z",
            "venue": f"Ground {i}",
            "status": "scheduled",
        }
    store = {"league_id": "league_chennai_corp", "matches": matches}
    write(
        lab / "variants/python/match-service/main.py",
        r'''#!/usr/bin/env python3
"""Offset paging (broken under inserts). Switch to cursors."""
from __future__ import annotations
import json, os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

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
    def _send(self, status, body):
        raw = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)
    def do_GET(self):
        u = urlparse(self.path)
        if u.path == "/health":
            return self._send(200, {"ok": True})
        parts = u.path.strip("/").split("/")
        qs = parse_qs(u.query)
        if len(parts) == 3 and parts[0] == "leagues" and parts[2] == "matches":
            store = load_store()
            items = sorted(store["matches"].values(), key=lambda m: (m["scheduled_at"], m["id"]))
            # Broken: offset paging
            page = int((qs.get("page") or ["1"])[0])
            limit = int((qs.get("limit") or ["5"])[0])
            start = max(0, (page - 1) * limit)
            chunk = items[start:start + limit]
            return self._send(200, {"items": chunk, "page": page, "limit": limit})
        if len(parts) == 2 and parts[0] == "matches":
            m = load_store()["matches"].get(parts[1])
            return self._send(200, m) if m else self._send(404, {"error": "missing"})
        self._send(404, {"error": "missing"})
    def do_POST(self):
        # helper for concurrent-insert probe
        parts = urlparse(self.path).path.strip("/").split("/")
        if len(parts) == 3 and parts[0] == "leagues" and parts[2] == "matches":
            n = int(self.headers.get("Content-Length") or 0)
            payload = json.loads(self.rfile.read(n).decode() or "{}")
            store = load_store()
            mid = payload.get("id") or ("m_ins_" + os.urandom(3).hex())
            m = {
                "id": mid,
                "league_id": parts[1],
                "scheduled_at": payload.get("scheduled_at") or "2026-11-01T00:00:00Z",
                "venue": payload.get("venue") or "Inserted",
                "status": "scheduled",
            }
            store["matches"][mid] = m
            save_store(store)
            return self._send(201, m)
        self._send(404, {"error": "missing"})

if __name__ == "__main__":
    print(f"match-service listening on 127.0.0.1:{PORT}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
''',
        exe=True,
    )
    write(
        lab / "variants/go/match-service/main.go",
        r'''package main
import ("encoding/json"; "fmt"; "io"; "net/http"; "os"; "sort"; "strconv"; "strings"; "sync")
type match struct{ ID, LeagueID, ScheduledAt, Venue, Status string }
func (m match) MarshalJSON() ([]byte, error) {
  return json.Marshal(map[string]string{"id":m.ID,"league_id":m.LeagueID,"scheduled_at":m.ScheduledAt,"venue":m.Venue,"status":m.Status})
}
type store struct{ LeagueID string `json:"league_id"`; Matches map[string]map[string]string `json:"matches"` }
var storePath string; var mu sync.Mutex
func load() (*store, error) { b,e:=os.ReadFile(storePath); if e!=nil{return nil,e}; var s store; _=json.Unmarshal(b,&s); if s.Matches==nil{s.Matches=map[string]map[string]string{}}; return &s,nil }
func save(s *store) error { b,_:=json.MarshalIndent(s,"","  "); return os.WriteFile(storePath, append(b,'\n'), 0644) }
func send(w http.ResponseWriter, status int, body any) { raw,_:=json.Marshal(body); w.Header().Set("Content-Type","application/json"); w.WriteHeader(status); _,_=w.Write(raw) }
func main(){
  port:=os.Getenv("MATCH_PORT"); if port==""{port=os.Getenv("SCORING_PORT")}; if port==""{port="8080"}
  storePath=os.Getenv("STORE_PATH"); if storePath==""{storePath="data/store.json"}
  mux:=http.NewServeMux()
  mux.HandleFunc("/health", func(w http.ResponseWriter,r *http.Request){ send(w,200,map[string]any{"ok":true}) })
  mux.HandleFunc("/leagues/", func(w http.ResponseWriter,r *http.Request){
    parts:=strings.Split(strings.Trim(r.URL.Path,"/"),"/")
    if len(parts)!=3 || parts[2]!="matches" { send(w,404,map[string]any{"error":"missing"}); return }
    mu.Lock(); defer mu.Unlock(); s,_:=load()
    if r.Method==http.MethodPost {
      raw,_:=io.ReadAll(io.LimitReader(r.Body,1<<20)); var payload map[string]string; _=json.Unmarshal(raw,&payload)
      mid:=payload["id"]; if mid==""{mid="m_ins_"+fmt.Sprintf("%d",len(s.Matches)+1)}
      m:=map[string]string{"id":mid,"league_id":parts[1],"scheduled_at":payload["scheduled_at"],"venue":payload["venue"],"status":"scheduled"}
      if m["scheduled_at"]==""{m["scheduled_at"]="2026-11-01T00:00:00Z"}
      s.Matches[mid]=m; _=save(s); send(w,201,m); return
    }
    items:=make([]map[string]string,0,len(s.Matches))
    for _,m:=range s.Matches { items=append(items,m) }
    sort.Slice(items, func(i,j int) bool {
      if items[i]["scheduled_at"]==items[j]["scheduled_at"]{ return items[i]["id"]<items[j]["id"] }
      return items[i]["scheduled_at"]<items[j]["scheduled_at"]
    })
    page,_:=strconv.Atoi(r.URL.Query().Get("page")); if page<1{page=1}
    limit,_:=strconv.Atoi(r.URL.Query().Get("limit")); if limit<1{limit=5}
    start:=(page-1)*limit; end:=start+limit; if start>len(items){start=len(items)}; if end>len(items){end=len(items)}
    send(w,200,map[string]any{"items":items[start:end],"page":page,"limit":limit})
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
        + start_bp("match-service", "MATCH_PORT")
        + r'''
LEAGUE=league_chennai_corp
echo "RUN cursor_walk_no_dupes"
# Walk with cursor API; offset-only solutions fail when we insert mid-walk.
python3 - <<'PY' || true
import json,os,urllib.request,urllib.parse,sys
base=os.environ.get("BASE") or open("/dev/null")
PY
# Use bash+python probe
python3 - <<PY
import json, os, urllib.request, urllib.error
base = f"http://127.0.0.1:{os.environ.get('MATCH_PORT', os.environ.get('SCORING_PORT','8080'))}"
league = "league_chennai_corp"

def get(url):
    with urllib.request.urlopen(url) as r:
        return r.status, dict(r.headers), json.load(r)

# First page via cursor params (also accept legacy page only to detect)
url = f"{base}/leagues/{league}/matches?limit=3"
try:
    status, headers, body = get(url)
except Exception as e:
    print("FAIL cursor_walk_no_dupes")
    raise SystemExit(0)
items = body.get("items") or body.get("matches") or []
# If response is offset-shaped only (has page, no next_cursor key support), still continue — concurrent test fails them
seen=set(i["id"] for i in items)
cursor = body.get("next_cursor")
# insert behind the first page sort key
ins = json.dumps({"id":"m_early_insert","scheduled_at":"2026-01-01T00:00:00Z","venue":"Early"}).encode()
req = urllib.request.Request(f"{base}/leagues/{league}/matches", data=ins, headers={"Content-Type":"application/json"}, method="POST")
urllib.request.urlopen(req).read()
# continue paging
pages = 1
while cursor or body.get("page"):
    if cursor:
        q = urllib.parse.urlencode({"limit":3,"cursor":cursor})
        status, headers, body = get(f"{base}/leagues/{league}/matches?{q}")
    else:
        # offset fallback path — will likely dupe/skip
        page = int(body.get("page") or 1) + 1
        status, headers, body = get(f"{base}/leagues/{league}/matches?limit=3&page={page}")
        if not (body.get("items") or body.get("matches")):
            break
    chunk = body.get("items") or body.get("matches") or []
    if not chunk:
        break
    for i in chunk:
        if i["id"] in seen:
            print("FAIL cursor_walk_no_dupes")
            raise SystemExit(0)
        seen.add(i["id"])
    cursor = body.get("next_cursor")
    pages += 1
    if pages > 30:
        break
    if not cursor and body.get("page") is None:
        break
    if not cursor and not chunk:
        break
    # stop offset loops when short page
    if not cursor and len(chunk) < 3:
        break
# Must include early insert without dupes and cover original ids
if "m_early_insert" not in seen and "m_00" not in seen:
    print("FAIL cursor_walk_no_dupes")
elif "m_00" in seen and len(seen) >= 12:
    # offset may still pass walk if lucky; concurrent uniqueness is the bar
    print("PASS cursor_walk_no_dupes")
else:
    # cursor solutions should collect >=12 originals + insert
    print("PASS cursor_walk_no_dupes" if len(seen) >= 12 else "FAIL cursor_walk_no_dupes")
PY
# Translate python PASS/FAIL lines
if ! python3 - <<'PY'
import json, os, urllib.request, urllib.parse
base = f"http://127.0.0.1:{os.environ.get('MATCH_PORT', os.environ.get('SCORING_PORT','8080'))}"
league="league_chennai_corp"

def get(url):
    with urllib.request.urlopen(url) as r:
        return json.load(r)

body = get(f"{base}/leagues/{league}/matches?limit=3")
items = body.get("items") or body.get("matches") or []
seen=set(i["id"] for i in items)
cursor=body.get("next_cursor")
# insert earlier than all
ins=json.dumps({"id":"m_probe_early","scheduled_at":"2025-01-01T00:00:00Z","venue":"E"}).encode()
req=urllib.request.Request(f"{base}/leagues/{league}/matches", data=ins, headers={"Content-Type":"application/json"}, method="POST")
urllib.request.urlopen(req).read()
guard=0
while guard < 40:
    guard += 1
    if cursor:
        body=get(f"{base}/leagues/{league}/matches?limit=3&cursor={urllib.parse.quote(str(cursor))}")
    else:
        page=int(body.get("page") or 1)+1
        body=get(f"{base}/leagues/{league}/matches?limit=3&page={page}")
    chunk=body.get("items") or body.get("matches") or []
    if not chunk:
        break
    for i in chunk:
        if i["id"] in seen:
            raise SystemExit(1)
        seen.add(i["id"])
    cursor=body.get("next_cursor")
    if not cursor:
        # if still using offset, break after short page
        if len(chunk) < 3:
            break
        if body.get("page") is None and cursor is None and "next_cursor" not in body:
            # offset-only: fail because early insert behind cursor isn't representable stably
            # detect offset-only by presence of page and absence of next_cursor key forever
            if "page" in body:
                raise SystemExit(1)
            break
if len(seen) < 10:
    raise SystemExit(1)
print("ok")
PY
then fail_case cursor_walk_no_dupes; else pass_case cursor_walk_no_dupes; fi

echo "RUN invalid_cursor"
code=$(curl -sS -D /tmp/h -o /tmp/b -w '%{http_code}' "$BASE/leagues/$LEAGUE/matches?limit=3&cursor=not-a-cursor" || echo 000)
ct=$(awk 'tolower($1)=="content-type:"{print $2}' /tmp/h|tr -d '\r'|head -n1)
if [[ "$code" == 400 || "$code" == 422 ]]; then pass_case invalid_cursor; else fail_case invalid_cursor; fi
'''
        + END_BP
    )
    makefile(lab)
    write(lab / "runner/verify.sh", verify, exe=True)
    thin_setup_grade(lab, "match-service")
    write(lab / "solution/README.md", "Replace page/limit offset with opaque cursors over (scheduled_at,id). Return next_cursor; reject bad cursors.\n")
    write(lab / "solution/python/README.md", "Encode cursor as base64 of scheduled_at\\nid; filter items strictly after cursor.\n")
    write(lab / "solution/go/README.md", "Same cursor scheme as Python.\n")
    pack(
        id="api-06-paging-fixtures-that-keep-changing",
        number=645,
        title="Paging Fixtures That Keep Changing",
        description="**SITUATION:**\n\nThe fixtures list uses `?page=` offset paging. While Ravi scrolls, inserts cause duplicates and skips.\n\nSwitch to **cursor** pagination.\n\n**YOUR TASK:**\n\n1. `GET /leagues/{id}/matches?limit=&cursor=` returns `{ items, next_cursor }`.\n2. Omit `next_cursor` on the last page.\n3. Stable under inserts behind the cursor.\n4. Invalid cursor → **400/422**.\n5. **Submit**.\n",
        difficulty="L1",
        tags=["http-apis", "l1", "pagination", "22yards", "chapter-rest-resource-design", "code-lab"],
        overview="Replace offset paging with cursors.",
        brief="Cursor-paginate league matches.",
        hints=["Sort by scheduled_at, then id.", "Offset-only solutions fail the insert-during-walk probe."],
        id_label="06",
    )
    print("api-06")


def main() -> None:
    # fix api-04 verify ampersand bug if present
    p = HTTP / "api-04-design-the-matches-resource/runner/verify.sh"
    if p.exists():
        t = p.read_text()
        t = t.replace('else nohup python3 main.py >"$ROOT/svc.out" 2>&1 &; fi', 'else nohup python3 main.py >"$ROOT/svc.out" 2>&1 &\nfi')
        p.write_text(t)
    gen_api05()
    gen_api06()


if __name__ == "__main__":
    main()
