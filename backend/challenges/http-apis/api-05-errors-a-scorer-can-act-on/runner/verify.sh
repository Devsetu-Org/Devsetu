#!/usr/bin/env bash
set -u
PORT="${SCORING_PORT:-${SCORING_PORT:-8080}}"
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
if [[ "$ok" != 1 ]]; then
  echo "FAIL service_health"
  tail -n 50 "$ROOT/svc.out" 2>/dev/null || true
  exit 1
fi
echo "PASS service_health"
echo "PHASE exec"
FAILED=0

problem_code(){ python3 -c 'import json; d=json.load(open("/tmp/b")); print(d.get("code",""))' 2>/dev/null || true; }
ctype_is_problem(){ awk 'tolower($1)=="content-type:"{print $2}' "$1" | tr -d '\r' | head -n1 | grep -qi 'application/problem+json'; }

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
python3 - <<'PY'
import json, pathlib, os
p=pathlib.Path(os.environ["STORE_PATH"])
d=json.loads(p.read_text())
d["matches"]["m_open"]={"id":"m_open","status":"live","legal_balls_in_over":0,"balls":[]}
p.write_text(json.dumps(d,indent=2)+"\n")
PY
kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true
sleep 0.2
cd "$SVC"
if [[ "$LANG" == go ]] && command -v go >/dev/null 2>&1; then
  nohup go run . >"$ROOT/svc.out" 2>&1 &
else
  nohup python3 main.py >"$ROOT/svc.out" 2>&1 &
fi
echo $! >"$ROOT/svc.pid"
for _ in $(seq 1 40); do curl -sf "$BASE/health" >/dev/null && break; sleep 0.2; done

hdr=$(mktemp)
code=$(curl -sS -D "$hdr" -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{"runs":99}' "$BASE/matches/m_open/balls" || echo 000)
c=$(problem_code)
if [[ "$code" == 422 || "$code" == 400 ]] && ctype_is_problem "$hdr" && [[ "$c" == "invalid_runs" || "$c" == "runs_out_of_range" ]]; then pass_case invalid_runs_problem; else fail_case invalid_runs_problem; fi

echo "RUN success_still_json"
hdr=$(mktemp)
code=$(curl -sS -D "$hdr" -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{"runs":4}' "$BASE/matches/m_open/balls" || echo 000)
ct=$(awk 'tolower($1)=="content-type:"{print $2}' "$hdr"|tr -d '\r'|head -n1|cut -d';' -f1)
if [[ "$code" == 201 || "$code" == 200 ]] && [[ "$ct" == "application/json" ]]; then pass_case success_still_json; else fail_case success_still_json; fi
echo "PHASE postexec"
if [[ -f "$ROOT/svc.pid" ]]; then kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true; fi
fuser -k "${PORT}/tcp" 2>/dev/null || true
echo "PHASE check"
if [[ "$FAILED" -ne 0 ]]; then echo "Run failed."; exit 1; fi
echo "Run succeeded."
exit 0
