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
echo "PHASE postexec"
if [[ -f "$ROOT/svc.pid" ]]; then kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true; fi
fuser -k "${PORT}/tcp" 2>/dev/null || true
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
