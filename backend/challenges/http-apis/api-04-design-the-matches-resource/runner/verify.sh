#!/usr/bin/env bash
set -u
PORT="${MATCH_PORT:-${SCORING_PORT:-8080}}"
BASE="http://127.0.0.1:${PORT}"
ROOT="$(cd "$(dirname "$0")" && pwd)"
SVC="$ROOT/match-service"
LEAGUE=league_chennai_corp
export MATCH_PORT="$PORT" STORE_PATH="${STORE_PATH:-$SVC/data/store.json}"
fail_case(){ echo "FAIL $1"; FAILED=1; }
pass_case(){ echo "PASS $1"; }

echo "PHASE wait"; echo "Waiting for resources… (runner ready)"
echo "PHASE preexec"; echo "Starting match-service…"
[[ -f "$SVC/main.py" || -f "$SVC/main.go" ]] || { echo "FAIL service_present"; exit 1; }

# reset store from packaged copy if present beside verify via learner files
fuser -k "${PORT}/tcp" 2>/dev/null || true; sleep 0.2
LANG="$(tr -d '[:space:]' < "$ROOT/LANGUAGE" 2>/dev/null || true)"
[[ -z "$LANG" ]] && { [[ -f "$SVC/main.go" && ! -f "$SVC/main.py" ]] && LANG=go || LANG=python; }
cd "$SVC"
if [[ "$LANG" == go ]] && command -v go >/dev/null; then nohup go run . >"$ROOT/svc.out" 2>&1 &
else nohup python3 main.py >"$ROOT/svc.out" 2>&1 &
fi
echo $! >"$ROOT/svc.pid"
ok=0; for _ in $(seq 1 40); do curl -sf "$BASE/health" >/dev/null && ok=1 && break; sleep 0.25; done
[[ "$ok" == 1 ]] || { echo "FAIL service_health"; tail -n 40 "$ROOT/svc.out"; exit 1; }
echo "PASS service_health"
echo "PHASE exec"; FAILED=0

echo "RUN list_200"
code=$(curl -sS -o /tmp/b -w '%{http_code}' "$BASE/leagues/$LEAGUE/matches" || echo 000)
if [[ "$code" == 200 ]] && python3 -c 'import json; d=json.load(open("/tmp/b")); assert isinstance(d,list) or isinstance(d.get("matches",d.get("items")),list)' 2>/dev/null; then pass_case list_200; else fail_case list_200; echo "got $code $(head -c200 /tmp/b)"; fi

echo "RUN create_201_location"
hdr=$(mktemp); body=$(mktemp)
code=$(curl -sS -D "$hdr" -o "$body" -w '%{http_code}' -X POST -H 'Content-Type: application/json' \
  -d '{"home_team_id":"t_chennai","away_team_id":"t_bay","venue":"MAC","scheduled_at":"2026-12-20T10:00:00Z"}' \
  "$BASE/leagues/$LEAGUE/matches" || echo 000)
loc=$(awk 'tolower($1)=="location:"{print $2}' "$hdr"|tr -d '\r'|head -n1)
mid=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1])).get("id",""))' "$body" 2>/dev/null || true)
if [[ "$code" == 201 && -n "$loc" && "$loc" == "/matches/$mid" ]]; then pass_case create_201_location; else fail_case create_201_location; echo "code=$code loc=$loc id=$mid"; fi

echo "RUN get_200"
code=$(curl -sS -o /tmp/b -w '%{http_code}' "$BASE/matches/m_seed_scheduled" || echo 000)
[[ "$code" == 200 ]] && pass_case get_200 || { fail_case get_200; echo "$code"; }

echo "RUN get_404"
code=$(curl -sS -o /tmp/b -w '%{http_code}' "$BASE/matches/m_missing" || echo 000)
[[ "$code" == 404 ]] && pass_case get_404 || fail_case get_404

echo "RUN patch_scheduled_200"
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X PATCH -H 'Content-Type: application/json' \
  -d '{"venue":"New Ground"}' "$BASE/matches/m_seed_scheduled" || echo 000)
[[ "$code" == 200 ]] && grep -q 'New Ground' /tmp/b && pass_case patch_scheduled_200 || fail_case patch_scheduled_200

echo "RUN patch_live_409"
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X PATCH -H 'Content-Type: application/json' \
  -d '{"venue":"Nope"}' "$BASE/matches/m_seed_live" || echo 000)
[[ "$code" == 409 ]] && pass_case patch_live_409 || fail_case patch_live_409

echo "RUN abandon_200"
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST "$BASE/matches/m_seed_scheduled/abandon" || echo 000)
[[ "$code" == 200 ]] && grep -q abandoned /tmp/b && pass_case abandon_200 || fail_case abandon_200

echo "RUN abandon_live_409"
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST "$BASE/matches/m_seed_live/abandon" || echo 000)
[[ "$code" == 409 ]] && pass_case abandon_live_409 || fail_case abandon_live_409

echo "RUN create_422"
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' \
  -d '{"home_team_id":"t_chennai"}' "$BASE/leagues/$LEAGUE/matches" || echo 000)
[[ "$code" == 422 || "$code" == 400 ]] && pass_case create_422 || fail_case create_422

echo "PHASE postexec"; kill $(cat "$ROOT/svc.pid") 2>/dev/null || true; fuser -k "${PORT}/tcp" 2>/dev/null || true
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
