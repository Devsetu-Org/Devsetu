#!/usr/bin/env bash
set -u
PORT="${MATCH_PORT:-${SCORING_PORT:-8080}}"
BASE="http://127.0.0.1:${PORT}"
ROOT="$(cd "$(dirname "$0")" && pwd)"
SVC="$ROOT/match-service"
export MATCH_PORT="$PORT"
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
if [[ "$ok" != 1 ]]; then
  echo "FAIL service_health"
  tail -n 50 "$ROOT/svc.out" 2>/dev/null || true
  exit 1
fi
echo "PASS service_health"
echo "PHASE exec"
FAILED=0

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
echo "PHASE postexec"
if [[ -f "$ROOT/svc.pid" ]]; then kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true; fi
fuser -k "${PORT}/tcp" 2>/dev/null || true
echo "PHASE check"
if [[ "$FAILED" -ne 0 ]]; then echo "Run failed."; exit 1; fi
echo "Run succeeded."
exit 0
