#!/usr/bin/env bash
# api-02 probe suite — Location, Content-Type, Accept, 415.
set -u
PORT="${MATCH_PORT:-${SCORING_PORT:-8080}}"
BASE="http://127.0.0.1:${PORT}"
ROOT="$(cd "$(dirname "$0")" && pwd)"
SVC="$ROOT/match-service"
export MATCH_PORT="$PORT"
export STORE_PATH="${STORE_PATH:-$SVC/data/store.json}"

fail_case() { echo "FAIL $1"; FAILED=1; }
pass_case() { echo "PASS $1"; }

echo "PHASE wait"
echo "Waiting for resources… (runner ready)"
echo "PHASE preexec"
echo "Starting match-service…"

if [[ ! -f "$SVC/main.py" && ! -f "$SVC/main.go" ]]; then
  echo "FAIL service_present"
  echo "match-service starter missing"
  exit 1
fi

if command -v python3 >/dev/null 2>&1 && [[ -f "$STORE_PATH" ]]; then
  python3 - <<PY
import json, pathlib
p = pathlib.Path("$STORE_PATH")
d = json.loads(p.read_text())
# keep seed match; clear extras from prior runs
seed = d.get("matches", {}).get("m_seed_chennai")
d["matches"] = {}
if seed:
  d["matches"]["m_seed_chennai"] = seed
p.write_text(json.dumps(d, indent=2) + "\n")
PY
fi

fuser -k "${PORT}/tcp" 2>/dev/null || true
sleep 0.2

LANG_FILE="$ROOT/LANGUAGE"
LANG="$(tr -d '[:space:]' < "$LANG_FILE" 2>/dev/null || true)"
if [[ -z "$LANG" ]]; then
  if [[ -f "$SVC/main.go" && ! -f "$SVC/main.py" ]]; then LANG=go; else LANG=python; fi
fi
cd "$SVC"
if [[ "$LANG" == "go" ]] && command -v go >/dev/null 2>&1; then
  nohup go run . >"$ROOT/match-service.out" 2>&1 &
else
  nohup python3 main.py >"$ROOT/match-service.out" 2>&1 &
fi
echo $! >"$ROOT/match.pid"

ok=0
for _ in $(seq 1 40); do
  if curl -sf "$BASE/health" >/dev/null 2>&1; then ok=1; break; fi
  sleep 0.25
done
if [[ "$ok" != 1 ]]; then
  echo "FAIL service_health"
  tail -n 40 "$ROOT/match-service.out" 2>/dev/null || true
  exit 1
fi
echo "PASS service_health"

echo "PHASE exec"
FAILED=0

echo "RUN create_201_location"
hdrs="$(mktemp)"
body="$(mktemp)"
code="$(curl -sS -D "$hdrs" -o "$body" -w '%{http_code}' -X POST \
  -H 'Content-Type: application/json' \
  -d '{"home":"Alpha","away":"Beta","venue":"Ground A"}' \
  "$BASE/matches" 2>/dev/null || echo "000")"
loc="$(awk 'tolower($1)=="location:"{print $2}' "$hdrs" | tr -d '\r' | head -n1)"
new_id="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1])).get("id",""))' "$body" 2>/dev/null || true)"
if [[ "$code" == "201" && -n "$loc" && -n "$new_id" && "$loc" == "/matches/$new_id" ]]; then
  pass_case create_201_location
else
  fail_case create_201_location
  echo "expected 201 + Location: /matches/{id}; got code=$code location=$loc id=$new_id"
fi

echo "RUN get_json_content_type"
hdrs="$(mktemp)"
code="$(curl -sS -D "$hdrs" -o /tmp/api_body -w '%{http_code}' \
  -H 'Accept: application/json' \
  "$BASE/matches/m_seed_chennai" 2>/dev/null || echo "000")"
ctype="$(awk 'tolower($1)=="content-type:"{print $2}' "$hdrs" | tr -d '\r' | head -n1 | cut -d';' -f1)"
if [[ "$code" == "200" && "$ctype" == "application/json" ]]; then
  pass_case get_json_content_type
else
  fail_case get_json_content_type
  echo "expected 200 application/json; got code=$code content-type=$ctype"
fi

echo "RUN accept_xml_406"
code="$(curl -sS -o /tmp/api_body -w '%{http_code}' \
  -H 'Accept: application/xml' \
  "$BASE/matches/m_seed_chennai" 2>/dev/null || echo "000")"
if [[ "$code" == "406" ]]; then
  pass_case accept_xml_406
else
  fail_case accept_xml_406
  echo "expected 406 for Accept: application/xml; got $code"
fi

echo "RUN wrong_content_type_415"
code="$(curl -sS -o /tmp/api_body -w '%{http_code}' -X POST \
  -H 'Content-Type: text/plain' \
  -d '{"home":"X","away":"Y"}' \
  "$BASE/matches" 2>/dev/null || echo "000")"
if [[ "$code" == "415" ]]; then
  pass_case wrong_content_type_415
else
  fail_case wrong_content_type_415
  echo "expected 415 for text/plain create; got $code"
fi

echo "RUN error_is_json"
hdrs="$(mktemp)"
code="$(curl -sS -D "$hdrs" -o /tmp/api_body -w '%{http_code}' \
  "$BASE/matches/m_does_not_exist" 2>/dev/null || echo "000")"
ctype="$(awk 'tolower($1)=="content-type:"{print $2}' "$hdrs" | tr -d '\r' | head -n1 | cut -d';' -f1)"
if [[ "$code" == "404" && "$ctype" == "application/json" ]]; then
  pass_case error_is_json
else
  fail_case error_is_json
  echo "expected 404 application/json error; got code=$code content-type=$ctype"
fi

echo "PHASE postexec"
if [[ -f "$ROOT/match.pid" ]]; then kill "$(cat "$ROOT/match.pid")" 2>/dev/null || true; fi
fuser -k "${PORT}/tcp" 2>/dev/null || true

echo "PHASE check"
if [[ "$FAILED" -ne 0 ]]; then
  echo "Run failed."
  exit 1
fi
echo "Run succeeded."
exit 0
