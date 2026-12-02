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
echo "PHASE postexec"
if [[ -f "$ROOT/svc.pid" ]]; then kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true; fi
fuser -k "${PORT}/tcp" 2>/dev/null || true
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
