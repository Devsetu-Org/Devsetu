#!/usr/bin/env python3
"""Generate HTTP & APIs Chapter 3 labs (api-10…12).

Uses a real .proto contract plus Connect-style JSON over HTTP
(`/match.v1.MatchService/GetPlayingXI`) so code-lab runners grade
without requiring native gRPC binaries in every pool image.
"""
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


def thin(lab: Path, plant: str) -> None:
    write(
        lab / "setup.sh",
        f"""#!/usr/bin/env bash
source "$(dirname "${{BASH_SOURCE[0]}}")/../_lib/lab.sh"
ensure_language_toolchain; fresh_yards; write_language_marker
plant_variant {plant} {plant}
# Proto lives beside the service in the variant tree.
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


def pack(cid: str, number: int, title: str, difficulty: str, tags: list[str], description: str, overview: str, brief: str, hints: list[str], id_label: str, entry: str) -> None:
    write(
        PACKS / f"{cid}.json",
        json.dumps(
            {
                "id": cid,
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
                    "codeLab": {"verify": ["make test"], "entryFile": entry},
                },
                "visibleTo": "admin",
                "tokens": 5,
            },
            indent=2,
        )
        + "\n",
    )


PROTO_V1 = '''syntax = "proto3";

package match.v1;

option go_package = "22yards/match/v1;matchv1";

// MatchService is the contract scorecard-service should call instead of scraping REST.
service MatchService {
  rpc GetPlayingXI(GetPlayingXIRequest) returns (PlayingXI);
}

message GetPlayingXIRequest {
  string match_id = 1;
}

message Player {
  string id = 1;
  string name = 2;
  int32 batting_order = 3;
  bool is_wicket_keeper = 4;
}

message Side {
  string team_id = 1;
  string team_name = 2;
  repeated Player players = 3;
}

message PlayingXI {
  string match_id = 1;
  Side home = 2;
  Side away = 3;
}
'''

STORE_XI = {
    "matches": {
        "m_local_t20": {
            "id": "m_local_t20",
            "home": {
                "team_id": "t_chennai",
                "team_name": "Chennai Corps",
                "players": [
                    {"id": "p_h1", "name": "A. Sharma", "batting_order": 1, "is_wicket_keeper": False, "is_captain": True},
                    {"id": "p_h2", "name": "B. Iyer", "batting_order": 2, "is_wicket_keeper": True, "is_captain": False},
                    {"id": "p_h3", "name": "C. Reddy", "batting_order": 3, "is_wicket_keeper": False, "is_captain": False},
                ],
            },
            "away": {
                "team_id": "t_bay",
                "team_name": "Bay XI",
                "players": [
                    {"id": "p_a1", "name": "D. Khan", "batting_order": 1, "is_wicket_keeper": False, "is_captain": True},
                    {"id": "p_a2", "name": "E. Das", "batting_order": 2, "is_wicket_keeper": False, "is_captain": False},
                ],
            },
        }
    }
}


def py_match_server_broken() -> str:
    return r'''#!/usr/bin/env python3
"""match-service — REST squad scrape still wins; implement GetPlayingXI RPC."""
from __future__ import annotations
import json, os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

PORT = int(os.environ.get("MATCH_PORT", os.environ.get("SCORING_PORT", "8080")))
STORE_PATH = Path(os.environ.get("STORE_PATH", "data/store.json"))

def load():
    return json.loads(STORE_PATH.read_text())

class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def log_message(self, fmt, *args):
        __import__("sys").stderr.write("%s - %s\n" % (self.address_string(), fmt % args))
    def _send(self, status, body, headers=None):
        raw = b"" if body is None else json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        if headers:
            for k, v in headers.items():
                self.send_header(k, v)
        self.end_headers()
        if raw:
            self.wfile.write(raw)
    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/health":
            return self._send(200, {"ok": True})
        # Fragile REST scrape path scorecard used to call.
        parts = path.strip("/").split("/")
        if len(parts) == 3 and parts[0] == "matches" and parts[2] == "squad":
            m = load()["matches"].get(parts[1])
            if not m:
                return self._send(404, {"error": "missing"})
            # Deliberately awkward shape that breaks when renamed.
            return self._send(200, {"squadHome": m["home"], "squadAway": m["away"]})
        self._send(404, {"error": "missing"})
    def do_POST(self):
        path = urlparse(self.path).path
        # Connect-style JSON RPC path for MatchService.GetPlayingXI
        if path in ("/match.v1.MatchService/GetPlayingXI", "/rpc/match.v1.MatchService/GetPlayingXI"):
            # Broken: unimplemented
            return self._send(501, {"code": "unimplemented", "message": "GetPlayingXI not implemented"})
        self._send(404, {"error": "missing"})

if __name__ == "__main__":
    print(f"match-service listening on 127.0.0.1:{PORT}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
'''


def go_match_server_broken() -> str:
    return r'''package main
import ("encoding/json"; "fmt"; "io"; "net/http"; "os"; "sync")
var storePath string; var mu sync.Mutex
func load() map[string]any {
  b,_:=os.ReadFile(storePath); var d map[string]any; _=json.Unmarshal(b,&d); return d
}
func send(w http.ResponseWriter, status int, body any) {
  raw,_:=json.Marshal(body); w.Header().Set("Content-Type","application/json"); w.WriteHeader(status); _,_=w.Write(raw)
}
func main(){
  port:=os.Getenv("MATCH_PORT"); if port==""{port=os.Getenv("SCORING_PORT")}; if port==""{port="8080"}
  storePath=os.Getenv("STORE_PATH"); if storePath==""{storePath="data/store.json"}
  mux:=http.NewServeMux()
  mux.HandleFunc("/health", func(w http.ResponseWriter,r *http.Request){ send(w,200,map[string]any{"ok":true}) })
  mux.HandleFunc("/matches/", func(w http.ResponseWriter,r *http.Request){
    // REST squad only
    if r.Method!=http.MethodGet { send(w,405,map[string]any{"error":"method"}); return }
    // /matches/{id}/squad
    send(w,200,map[string]any{"squadHome":map[string]any{},"squadAway":map[string]any{}})
  })
  mux.HandleFunc("/match.v1.MatchService/GetPlayingXI", func(w http.ResponseWriter,r *http.Request){
    _,_=io.ReadAll(io.LimitReader(r.Body,1<<20))
    send(w,501,map[string]any{"code":"unimplemented","message":"GetPlayingXI not implemented"})
  })
  fmt.Printf("match-service listening on 127.0.0.1:%s\n", port)
  _=http.ListenAndServe("127.0.0.1:"+port, mux)
}
'''


def api10() -> None:
    lab = HTTP / "api-10-grpc-playing-xi"
    write(
        lab / "README.md",
        """# gRPC: Who's in the Playing XI?

`scorecard-service` used to scrape awkward REST squad JSON. Define the `match.v1` contract and implement `GetPlayingXI`.

## Layout

- `protos/match/v1/match.proto` — service contract
- `match-service/` — implement the RPC
- JSON Connect-style path used by the lab runner: `POST /match.v1.MatchService/GetPlayingXI`

Seeded match: `m_local_t20`.

Edit `match-service` main, then **Submit**.
""",
    )
    for lang in ("python", "go"):
        write(lab / f"variants/{lang}/protos/match/v1/match.proto", PROTO_V1)
        write(lab / f"variants/{lang}/match-service/data/store.json", json.dumps(STORE_XI, indent=2) + "\n")
    write(lab / "variants/python/match-service/main.py", py_match_server_broken(), exe=True)
    # proto also copied at variant root for editor visibility - plant walks whole variant
    write(lab / "variants/python/match-service/../protos/match/v1/match.proto", PROTO_V1)  # already written
    write(lab / "variants/go/match-service/main.go", go_match_server_broken())
    write(lab / "variants/go/match-service/go.mod", "module match-service\n\ngo 1.22\n")

    verify = (
        "#!/usr/bin/env bash\nset -u\n"
        + start("match-service")
        + r'''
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
python3 - <<'PY' && pass_case get_playing_xi_ok || fail_case get_playing_xi_ok
import json,sys
d=json.load(open("/tmp/b"))
assert open("/tmp/code","w") or True
PY
code_file=/tmp/rpc_code
echo "$code" > /tmp/rpc_code
if [[ "$code" == 200 ]]; then
  if python3 - <<'PY'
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
print("ok")
PY
  then pass_case get_playing_xi_ok; else fail_case get_playing_xi_ok; fi
else
  fail_case get_playing_xi_ok
  echo "expected 200 from GetPlayingXI, got $code $(head -c160 /tmp/b)"
fi

echo "RUN unknown_match"
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' \
  -d '{"match_id":"m_missing"}' "$BASE/match.v1.MatchService/GetPlayingXI" || echo 000)
[[ "$code" == 404 || "$code" == 5 ]] && fail_case unknown_match
# accept 404 or gRPC NOT_FOUND mapped to 404/5xx with not_found
if [[ "$code" == 404 ]] || grep -qi 'not_found\|NOT_FOUND\|missing' /tmp/b; then pass_case unknown_match; else fail_case unknown_match; fi
'''
        + END
    )
    # fix the botched unknown_match logic
    verify = (
        "#!/usr/bin/env bash\nset -u\n"
        + start("match-service")
        + r'''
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
'''
        + END
    )
    makefile(lab)
    write(lab / "runner/verify.sh", verify, exe=True)
    thin(lab, "match-service")
    # Also plant protos - plant_variant only plants one dir. Put protos inside match-service or copy both.
    # Better: put protos under match-service/protos so one plant covers it.
    for lang in ("python", "go"):
        write(lab / f"variants/{lang}/match-service/protos/match/v1/match.proto", PROTO_V1)
    write(
        lab / "solution/README.md",
        """# Solution — GetPlayingXI

Implement `POST /match.v1.MatchService/GetPlayingXI` reading `data/store.json`. Return PlayingXI JSON matching the proto (`match_id`, `home`, `away`, players with batting_order / is_wicket_keeper). Unknown match → 404.
""",
    )
    write(lab / "solution/python/README.md", "Map store home/away into the PlayingXI JSON shape; stop returning 501.\n")
    write(lab / "solution/go/README.md", "Same JSON shape as Python on the Connect path.\n")
    pack(
        cid="api-10-grpc-playing-xi",
        number=649,
        title="gRPC: Who's in the Playing XI?",
        difficulty="L1",
        tags=["http-apis", "l1", "grpc", "rpc", "22yards", "chapter-service-to-service-rpc", "code-lab"],
        entry="match-service/main.py",
        id_label="10",
        overview="Replace fragile REST squad scraping with match.v1 GetPlayingXI.",
        brief="Implement GetPlayingXI from the match.v1 contract.",
        hints=[
            "The lab runner calls POST /match.v1.MatchService/GetPlayingXI with JSON {\"match_id\":\"m_local_t20\"}.",
            "Keep protos/match/v1/match.proto defining rpc GetPlayingXI and message PlayingXI.",
            "Seeded captain/keeper flags live on players in data/store.json — return them for api-12 later.",
        ],
        description="""**SITUATION:**

You are on **Yards Core** at **22 Yards**. `scorecard-service` still builds the fan XI widget by scraping `GET /matches/{id}/squad` — a JSON shape Jordan once called "squadHome / squadAway soup". Last week Platform renamed a nested field and every scorecard on the fan site showed blank names for forty minutes.

Product wants a real service contract: `match.v1.MatchService` with unary `GetPlayingXI`. Scorecard should call that RPC instead of scraping REST. The proto already lives under `protos/match/v1/match.proto`; `match-service` still returns **501 Unimplemented** on the Connect-style JSON path the lab runner uses (`POST /match.v1.MatchService/GetPlayingXI`).

Seeded match `m_local_t20` has a full home and away XI in `data/store.json` (including keeper flags you will lean on in a later lab).

**YOUR TASK:**

1. Keep (or complete) `protos/match/v1/match.proto` with `MatchService.GetPlayingXI` and the PlayingXI / Side / Player messages.
2. Implement `GetPlayingXI` so a request for `m_local_t20` returns **200** with `match_id`, `home`, and `away` sides and their players (`id`, `name`, `batting_order`, `is_wicket_keeper`).
3. Unknown `match_id` → **404** (or a NOT_FOUND-shaped error the probe accepts).
4. Do not leave the graded path as **501**.
5. **Submit**.
""",
    )
    print("api-10")


def api11() -> None:
    lab = HTTP / "api-11-slow-service-hangs-scorecard"
    write(
        lab / "README.md",
        """# One Slow Service Hangs Every Scorecard

When match-service stalls, every fan scorecard hangs. Add a deadline and retry only retryable failures.

## Layout

- `match-service/` — upstream XI RPC (supports chaos via header `X-Chaos`)
- `scorecard-service/` — fan HTTP API that must call match-service with a budget

Fan route: `GET /fan/matches/{id}/xi` → uses GetPlayingXI under the hood.

Chaos values: `slow`, `unavailable`, `not_found`, `unavailable_then_ok`.

Edit `scorecard-service`, then **Submit**.
""",
    )
    # Shared store
    for lang in ("python", "go"):
        write(lab / f"variants/{lang}/match-service/data/store.json", json.dumps(STORE_XI, indent=2) + "\n")
        write(lab / f"variants/{lang}/match-service/protos/match/v1/match.proto", PROTO_V1)
        write(lab / f"variants/{lang}/scorecard-service/data/store.json", json.dumps({"upstream": "http://127.0.0.1:8081"}, indent=2) + "\n")

    write(
        lab / "variants/python/match-service/main.py",
        r'''#!/usr/bin/env python3
"""Upstream match-service with chaos hooks for api-11."""
from __future__ import annotations
import json, os, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

PORT = int(os.environ.get("MATCH_PORT", "8081"))
STORE_PATH = Path(os.environ.get("STORE_PATH", "data/store.json"))
_unavail_hits = {}

def load():
    return json.loads(STORE_PATH.read_text())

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
        self._send(404, {"error": "missing"})
    def do_POST(self):
        global _unavail_hits
        path = urlparse(self.path).path
        if path != "/match.v1.MatchService/GetPlayingXI":
            return self._send(404, {"error": "missing"})
        n = int(self.headers.get("Content-Length") or 0)
        payload = json.loads(self.rfile.read(n).decode() or "{}")
        chaos = (self.headers.get("X-Chaos") or "").strip()
        mid = payload.get("match_id") or ""
        if chaos == "slow":
            time.sleep(2.0)
        if chaos == "not_found":
            return self._send(404, {"code": "NOT_FOUND", "message": "match missing"})
        if chaos == "unavailable":
            return self._send(503, {"code": "UNAVAILABLE", "message": "upstream down"})
        if chaos == "unavailable_then_ok":
            key = mid or "default"
            _unavail_hits[key] = _unavail_hits.get(key, 0) + 1
            if _unavail_hits[key] <= 2:
                return self._send(503, {"code": "UNAVAILABLE", "message": "blip"})
        m = load()["matches"].get(mid)
        if not m:
            return self._send(404, {"code": "NOT_FOUND", "message": "match missing"})
        self._send(200, {"match_id": mid, "home": m["home"], "away": m["away"]})

if __name__ == "__main__":
    print(f"match-service listening on 127.0.0.1:{PORT}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
''',
        exe=True,
    )
    write(
        lab / "variants/python/scorecard-service/main.py",
        r'''#!/usr/bin/env python3
"""Fan scorecard — broken: no deadline / retries everything or hangs."""
from __future__ import annotations
import json, os, urllib.request, urllib.error
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

PORT = int(os.environ.get("SCORECARD_PORT", os.environ.get("SCORING_PORT", "8080")))
UPSTREAM = os.environ.get("MATCH_UPSTREAM", "http://127.0.0.1:8081")

def call_xi(match_id: str, chaos: str = ""):
    # Broken: no timeout, no selective retry.
    req = urllib.request.Request(
        f"{UPSTREAM}/match.v1.MatchService/GetPlayingXI",
        data=json.dumps({"match_id": match_id}).encode(),
        headers={"Content-Type": "application/json", **({"X-Chaos": chaos} if chaos else {})},
        method="POST",
    )
    with urllib.request.urlopen(req) as resp:  # noqa: S310 — lab localhost
        return resp.status, json.load(resp)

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
        if len(parts) == 4 and parts[0] == "fan" and parts[1] == "matches" and parts[3] == "xi":
            chaos = self.headers.get("X-Chaos") or ""
            try:
                status, body = call_xi(parts[2], chaos)
                return self._send(status, body)
            except Exception as e:  # noqa: BLE001
                return self._send(500, {"error": str(e)})
        self._send(404, {"error": "missing"})

if __name__ == "__main__":
    print(f"scorecard-service listening on 127.0.0.1:{PORT} upstream={UPSTREAM}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
''',
        exe=True,
    )
    # Go variants - scorecard broken similarly; match-service with chaos
    write(
        lab / "variants/go/match-service/main.go",
        r'''package main
import ("encoding/json"; "fmt"; "io"; "net/http"; "os"; "sync"; "time")
var storePath string; var mu sync.Mutex; var hits = map[string]int{}
func load() map[string]any { b,_:=os.ReadFile(storePath); var d map[string]any; _=json.Unmarshal(b,&d); return d }
func send(w http.ResponseWriter, status int, body any) { raw,_:=json.Marshal(body); w.Header().Set("Content-Type","application/json"); w.WriteHeader(status); _,_=w.Write(raw) }
func main(){
  port:=os.Getenv("MATCH_PORT"); if port==""{port="8081"}
  storePath=os.Getenv("STORE_PATH"); if storePath==""{storePath="data/store.json"}
  mux:=http.NewServeMux()
  mux.HandleFunc("/health", func(w http.ResponseWriter,r *http.Request){ send(w,200,map[string]any{"ok":true}) })
  mux.HandleFunc("/match.v1.MatchService/GetPlayingXI", func(w http.ResponseWriter,r *http.Request){
    raw,_:=io.ReadAll(io.LimitReader(r.Body,1<<20)); var payload map[string]string; _=json.Unmarshal(raw,&payload)
    chaos:=r.Header.Get("X-Chaos"); mid:=payload["match_id"]
    if chaos=="slow" { time.Sleep(2*time.Second) }
    if chaos=="not_found" { send(w,404,map[string]any{"code":"NOT_FOUND"}); return }
    if chaos=="unavailable" { send(w,503,map[string]any{"code":"UNAVAILABLE"}); return }
    if chaos=="unavailable_then_ok" {
      mu.Lock(); hits[mid]++; n:=hits[mid]; mu.Unlock()
      if n<=2 { send(w,503,map[string]any{"code":"UNAVAILABLE"}); return }
    }
    d:=load(); matches,_:=d["matches"].(map[string]any); m,_:=matches[mid].(map[string]any)
    if m==nil { send(w,404,map[string]any{"code":"NOT_FOUND"}); return }
    send(w,200,map[string]any{"match_id":mid,"home":m["home"],"away":m["away"]})
  })
  fmt.Printf("match-service listening on 127.0.0.1:%s\n", port)
  _=http.ListenAndServe("127.0.0.1:"+port, mux)
}
''',
    )
    write(lab / "variants/go/match-service/go.mod", "module match-service\n\ngo 1.22\n")
    write(
        lab / "variants/go/scorecard-service/main.go",
        r'''package main
import ("bytes"; "encoding/json"; "fmt"; "io"; "net/http"; "os"; "strings"; "time")
func send(w http.ResponseWriter, status int, body any) { raw,_:=json.Marshal(body); w.Header().Set("Content-Type","application/json"); w.WriteHeader(status); _,_=w.Write(raw) }
func main(){
  port:=os.Getenv("SCORECARD_PORT"); if port==""{port=os.Getenv("SCORING_PORT")}; if port==""{port="8080"}
  upstream:=os.Getenv("MATCH_UPSTREAM"); if upstream==""{upstream="http://127.0.0.1:8081"}
  mux:=http.NewServeMux()
  mux.HandleFunc("/health", func(w http.ResponseWriter,r *http.Request){ send(w,200,map[string]any{"ok":true}) })
  mux.HandleFunc("/fan/matches/", func(w http.ResponseWriter,r *http.Request){
    // /fan/matches/{id}/xi
    parts:=strings.Split(strings.Trim(r.URL.Path,"/"),"/")
    if len(parts)!=4 || parts[0]!="fan" || parts[3]!="xi" { send(w,404,map[string]any{"error":"missing"}); return }
    body,_:=json.Marshal(map[string]string{"match_id":parts[2]})
    req,_:=http.NewRequest(http.MethodPost, upstream+"/match.v1.MatchService/GetPlayingXI", bytes.NewReader(body))
    req.Header.Set("Content-Type","application/json")
    if c:=r.Header.Get("X-Chaos"); c!="" { req.Header.Set("X-Chaos", c) }
    // Broken: huge timeout
    client:=&http.Client{Timeout: 30*time.Second}
    resp,err:=client.Do(req)
    if err!=nil { send(w,500,map[string]any{"error":err.Error()}); return }
    defer resp.Body.Close()
    raw,_:=io.ReadAll(resp.Body)
    w.Header().Set("Content-Type","application/json"); w.WriteHeader(resp.StatusCode); _,_=w.Write(raw)
  })
  fmt.Printf("scorecard-service listening on 127.0.0.1:%s\n", port)
  _=http.ListenAndServe("127.0.0.1:"+port, mux)
}
''',
    )
    write(lab / "variants/go/scorecard-service/go.mod", "module scorecard-service\n\ngo 1.22\n")

    # plant both services: put them under one variant root already
    verify = r'''#!/usr/bin/env bash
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
'''
    makefile(lab)
    write(lab / "runner/verify.sh", verify, exe=True)
    # setup plants whole variant - need both services in variant root
    write(
        lab / "setup.sh",
        """#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
ensure_language_toolchain; fresh_yards; write_language_marker
# Plant entire language variant (match-service + scorecard-service)
host_src="$(lab_dir)/variants/${LAB_LANGUAGE}"
[[ -d "$host_src" ]] || fail "missing $host_src"
in_box "rm -rf $YARDS/*; install -d -o learner -g learner -m 755 $YARDS"
tar -C "$host_src" -cf - . | kubectl --request-timeout="$KUBECTL_EXEC_TIMEOUT" \
  -n "$LEARNER_NS" exec -i "$BOX_POD" -c "$BOX_CONTAINER" -- \
  bash -c "tar -C $YARDS -xf - && chown -R learner:learner $YARDS"
ok "api-11 planted"
""",
        exe=True,
    )
    write(lab / "grade.sh", """#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
pass "use code-lab Submit (runner/verify.sh)"
""", exe=True)
    write(
        lab / "solution/README.md",
        """# Solution — Deadlines & retries

In `scorecard-service`, call upstream with a short timeout (~300–500ms). On timeout return 503/504. Retry UNAVAILABLE / deadline a few times with backoff. Never retry NOT_FOUND (404).
""",
    )
    write(lab / "solution/python/README.md", "urllib timeout=0.4; retry loop only when status==503 or URLError timeout.\n")
    write(lab / "solution/go/README.md", "http.Client{Timeout: 400 * time.Millisecond}; retry on 503 only.\n")
    pack(
        cid="api-11-slow-service-hangs-scorecard",
        number=650,
        title="One Slow Service Hangs Every Scorecard",
        difficulty="L2",
        tags=["http-apis", "l2", "deadlines", "retries", "grpc", "22yards", "chapter-service-to-service-rpc", "code-lab"],
        entry="scorecard-service/main.py",
        id_label="11",
        overview="Scorecard hangs when match-service is slow; add deadlines and selective retries.",
        brief="Budget GetPlayingXI calls; retry only retryable failures.",
        hints=[
            "Probe sends X-Chaos: slow|not_found|unavailable_then_ok on the fan request.",
            "A 2s upstream sleep must not block the fan API for the full sleep.",
            "NOT_FOUND must not be retried into a storm.",
        ],
        description="""**SITUATION:**

On a sold-out Saturday, `match-service` stuttered under load. Every fan scorecard that needed a playing XI waited on an upstream call with **no deadline**. The edge gateway timed out first; users saw spinners for half a minute while Yards Core's on-call watched thread pools fill with stuck GetPlayingXI calls.

Jordan wants `scorecard-service` to enforce a short client budget (a few hundred milliseconds for this lab), fail fast to the fan with **503/504** when the budget blows, and retry **only** retryable upstream failures (`UNAVAILABLE` / deadline). A clean `NOT_FOUND` must be attempted **once**.

`match-service` already implements GetPlayingXI and understands chaos header `X-Chaos` (`slow`, `not_found`, `unavailable`, `unavailable_then_ok`). Your job is the scorecard client behaviour on `GET /fan/matches/{id}/xi`.

**YOUR TASK:**

1. Call upstream GetPlayingXI with a tight deadline (about **200–500ms**).
2. When the deadline is exceeded, return a clear fan error quickly — do **not** hang for the full upstream sleep.
3. Retry `UNAVAILABLE` (and deadline-class failures) with a small capped attempt count; **never** retry `NOT_FOUND`.
4. Happy path for `m_local_t20` still returns the XI.
5. **Submit**.
""",
    )
    print("api-11")


def api12() -> None:
    lab = HTTP / "api-12-evolve-the-proto-safely"
    write(
        lab / "README.md",
        """# Evolve the Proto Safely

Add `is_captain` additively. Do not reuse field numbers. Old and new clients must both work.

## Layout

- `protos/match/v1/match.proto`
- `match-service/` — serve PlayingXI including captain when present
- `answers/proto-evolution.md` — short note on reusing field number 3

Edit proto + service (+ answers), then **Submit**.
""",
    )
    # Starter proto WITHOUT is_captain — learner adds it as field 5
    proto_starter = '''syntax = "proto3";

package match.v1;

option go_package = "22yards/match/v1;matchv1";

service MatchService {
  rpc GetPlayingXI(GetPlayingXIRequest) returns (PlayingXI);
}

message GetPlayingXIRequest {
  string match_id = 1;
}

message Player {
  string id = 1;
  string name = 2;
  int32 batting_order = 3;
  bool is_wicket_keeper = 4;
  // TODO: add is_captain additively — do not reuse numbers.
}

message Side {
  string team_id = 1;
  string team_name = 2;
  repeated Player players = 3;
}

message PlayingXI {
  string match_id = 1;
  Side home = 2;
  Side away = 3;
}
'''
    # Include a removed field scenario: comment that jersey_number was 5 then wrongly reused — starter has reserved empty
    # Actually curriculum: add is_captain, reserved if removed. Starter could have obsolete `string nickname = 5` removed needing reserved 5, and is_captain as 6.
    # Simpler: starter missing is_captain; bad ticket says don't reuse batting_order's number. Learner adds `bool is_captain = 5` and writes answers about reusing 3.

    for lang in ("python", "go"):
        write(lab / f"variants/{lang}/match-service/protos/match/v1/match.proto", proto_starter)
        write(lab / f"variants/{lang}/match-service/data/store.json", json.dumps(STORE_XI, indent=2) + "\n")
        write(lab / f"variants/{lang}/answers/proto-evolution.md", "# Proto evolution\n\n(Write what breaks if you reuse field number 3.)\n")

    write(
        lab / "variants/python/match-service/main.py",
        r'''#!/usr/bin/env python3
"""Serves XI but strips is_captain — evolve proto + response."""
from __future__ import annotations
import json, os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

PORT = int(os.environ.get("MATCH_PORT", os.environ.get("SCORING_PORT", "8080")))
STORE_PATH = Path(os.environ.get("STORE_PATH", "data/store.json"))

def load():
    return json.loads(STORE_PATH.read_text())

def public_side(side: dict) -> dict:
    players = []
    for p in side.get("players") or []:
        # Broken for new clients: drops is_captain
        players.append({
            "id": p["id"],
            "name": p["name"],
            "batting_order": p["batting_order"],
            "is_wicket_keeper": p.get("is_wicket_keeper", False),
        })
    return {"team_id": side["team_id"], "team_name": side["team_name"], "players": players}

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
        self._send(404, {"error": "missing"})
    def do_POST(self):
        if urlparse(self.path).path != "/match.v1.MatchService/GetPlayingXI":
            return self._send(404, {"error": "missing"})
        n = int(self.headers.get("Content-Length") or 0)
        payload = json.loads(self.rfile.read(n).decode() or "{}")
        m = load()["matches"].get(payload.get("match_id"))
        if not m:
            return self._send(404, {"code": "NOT_FOUND"})
        self._send(200, {
            "match_id": m["id"],
            "home": public_side(m["home"]),
            "away": public_side(m["away"]),
        })

if __name__ == "__main__":
    print(f"match-service listening on 127.0.0.1:{PORT}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
''',
        exe=True,
    )
    write(
        lab / "variants/go/match-service/main.go",
        r'''package main
import ("encoding/json"; "fmt"; "io"; "net/http"; "os")
func load() map[string]any { b,_:=os.ReadFile(os.Getenv("STORE_PATH")); if len(b)==0 { b,_=os.ReadFile("data/store.json") }; var d map[string]any; _=json.Unmarshal(b,&d); return d }
func send(w http.ResponseWriter, status int, body any) { raw,_:=json.Marshal(body); w.Header().Set("Content-Type","application/json"); w.WriteHeader(status); _,_=w.Write(raw) }
func side(s map[string]any) map[string]any {
  var players []map[string]any
  for _, raw := range s["players"].([]any) {
    p:=raw.(map[string]any)
    players=append(players, map[string]any{"id":p["id"],"name":p["name"],"batting_order":p["batting_order"],"is_wicket_keeper":p["is_wicket_keeper"]})
  }
  return map[string]any{"team_id":s["team_id"],"team_name":s["team_name"],"players":players}
}
func main(){
  port:=os.Getenv("MATCH_PORT"); if port==""{port=os.Getenv("SCORING_PORT")}; if port==""{port="8080"}
  mux:=http.NewServeMux()
  mux.HandleFunc("/health", func(w http.ResponseWriter,r *http.Request){ send(w,200,map[string]any{"ok":true}) })
  mux.HandleFunc("/match.v1.MatchService/GetPlayingXI", func(w http.ResponseWriter,r *http.Request){
    raw,_:=io.ReadAll(io.LimitReader(r.Body,1<<20)); var payload map[string]string; _=json.Unmarshal(raw,&payload)
    d:=load(); matches:=d["matches"].(map[string]any); m,_:=matches[payload["match_id"]].(map[string]any)
    if m==nil { send(w,404,map[string]any{"code":"NOT_FOUND"}); return }
    send(w,200,map[string]any{"match_id":m["id"],"home":side(m["home"].(map[string]any)),"away":side(m["away"].(map[string]any))})
  })
  fmt.Printf("match-service listening on 127.0.0.1:%s\n", port)
  _=http.ListenAndServe("127.0.0.1:"+port, mux)
}
''',
    )
    write(lab / "variants/go/match-service/go.mod", "module match-service\n\ngo 1.22\n")

    verify = (
        "#!/usr/bin/env bash\nset -u\n"
        + start("match-service")
        + r'''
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
host_src="$(lab_dir)/variants/${LAB_LANGUAGE}"
in_box "rm -rf $YARDS/*; install -d -o learner -g learner -m 755 $YARDS"
tar -C "$host_src" -cf - . | kubectl --request-timeout="$KUBECTL_EXEC_TIMEOUT" \
  -n "$LEARNER_NS" exec -i "$BOX_POD" -c "$BOX_CONTAINER" -- \
  bash -c "tar -C $YARDS -xf - && chown -R learner:learner $YARDS"
ok "api-12 planted"
""",
        exe=True,
    )
    write(lab / "grade.sh", """#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
pass "use code-lab Submit (runner/verify.sh)"
""", exe=True)
    write(
        lab / "solution/README.md",
        """# Solution — Proto evolution

Add `bool is_captain = 5;` (new number). Include captain in JSON responses. Write `answers/proto-evolution.md` explaining that reusing field `3` would decode batting_order as a bool on old/new clients and corrupt the wire.
""",
    )
    write(lab / "solution/python/README.md", "Pass through is_captain from store into each player object.\n")
    write(lab / "solution/go/README.md", "Include is_captain in the player map.\n")
    pack(
        cid="api-12-evolve-the-proto-safely",
        number=651,
        title="Evolve the Proto Safely",
        difficulty="L2",
        tags=["http-apis", "l2", "protobuf", "compatibility", "22yards", "chapter-service-to-service-rpc", "code-lab"],
        entry="match-service/main.py",
        id_label="12",
        overview="Add is_captain additively; keep old clients working; document field-number reuse.",
        brief="Evolve PlayingXI without breaking wire compatibility.",
        hints=[
            "New fields must use a new number — never reuse batting_order's 3.",
            "Store already has is_captain on players; the starter strips it on the way out.",
            "answers/proto-evolution.md needs a real explanation (≥20 words).",
        ],
        description="""**SITUATION:**

Product wants the fan XI widget to show a crown on the captain. Last quarter someone "renamed" a proto field by changing its name but keeping the **same field number**, shipped it, and old scorecard builds started reading batting order as garbage — blank widgets again, Slack on fire.

Jordan put a sticky on your monitor: **additive evolution only**. Add `is_captain` with a **new** field number. If you ever remove a field, `reserved` that number. Old clients must still parse PlayingXI; new clients must see who the captain is. Write a short note in `answers/proto-evolution.md` about what would break if you reused field number `3`.

The starter proto and response omit `is_captain` even though `data/store.json` already knows the captains for `m_local_t20`.

**YOUR TASK:**

1. Add `is_captain` to `Player` in `protos/match/v1/match.proto` with a **new** field number (do not reuse `3`).
2. Return `is_captain` on GetPlayingXI players so a new client can find the home captain.
3. Keep existing fields (`id`, `name`, `batting_order`, `is_wicket_keeper`) intact for old clients.
4. In `answers/proto-evolution.md`, explain in your own words what goes wrong if you reuse field number `3`.
5. **Submit**.
""",
    )
    print("api-12")


def fix_ampersands() -> None:
    for p in HTTP.glob("api-1*/runner/verify.sh"):
        t = p.read_text()
        n = re.sub(r"2>&1 &; else", "2>&1 &\nelse", t)
        n = re.sub(r"2>&1 &; fi", "2>&1 &\nfi", n)
        if n != t:
            p.write_text(n)


if __name__ == "__main__":
    api10()
    api11()
    api12()
    fix_ampersands()
    print("done")
