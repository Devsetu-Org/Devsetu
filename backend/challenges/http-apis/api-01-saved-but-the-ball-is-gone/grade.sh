#!/usr/bin/env bash
# Black-box status-code matrix against scoring-service. Language-agnostic.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

MATCH_ID="$(seed_value match-id)"
MATCH_ID="${MATCH_ID:-$MATCH_ID_DEFAULT}"
PORT="$(seed_value scoring-port)"
PORT="${PORT:-$SCORING_PORT}"
BASE="http://127.0.0.1:${PORT}"

# Prefer the language the session planted (learner may have restarted).
LAB_LANGUAGE="$(seed_value language)"
LAB_LANGUAGE="${LAB_LANGUAGE:-python}"

# Make sure something is listening (learner may have killed it mid-edit).
if ! in_box "curl -sf $BASE/health" >/dev/null 2>&1; then
  start_scoring || true
fi
in_box "curl -sf $BASE/health" >/dev/null 2>&1 || fail "scoring-service is not healthy on :$PORT — run ~/22yards/bin/restart-scoring"
ok "service healthy"

post_code() {
  local path=$1 body=$2
  in_box "curl -sS -o /tmp/api_body -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d $(printf '%q' "$body") $BASE$path"
}

get_code() {
  local path=$1
  in_box "curl -sS -o /tmp/api_body -w '%{http_code}' $BASE$path"
}

# --- success: create a four ---
code="$(post_code "/matches/${MATCH_ID}/balls" '{"runs":4}')"
if [[ "$code" == "201" || "$code" == "200" ]]; then
  ok "success returns 2xx ($code)"
else
  fail "recording a valid four should return 201 (or 200); got HTTP $code"
fi

# Persist check
balls_json="$(in_box "curl -sS $BASE/matches/${MATCH_ID}/balls")"
echo "$balls_json" | grep -q '"runs": *4' || fail "GET /matches/$MATCH_ID/balls should include the saved four"
ok "valid ball persisted"

# --- unknown match → 404 ---
code="$(post_code "/matches/m_does_not_exist/balls" '{"runs":1}')"
if [[ "$code" == "404" ]]; then
  ok "unknown match → 404"
else
  fail "unknown match should return 404; got HTTP $code (scorer apps treat 2xx as Saved)"
fi

# --- validation → 422 ---
code="$(post_code "/matches/${MATCH_ID}/balls" '{"runs":99}')"
if [[ "$code" == "422" || "$code" == "400" ]]; then
  ok "invalid runs → $code"
else
  fail "runs=99 should return 422 (or 400); got HTTP $code"
fi

# --- injected server failure → 5xx ---
code="$(post_code "/matches/${MATCH_ID}/balls" '{"runs":1,"note":"__inject_server_error__"}')"
if [[ "$code" =~ ^5 ]]; then
  ok "injected failure → $code"
else
  fail "forced server error should return 5xx, not $code"
fi

# Body must not look like success on the last failure (best-effort).
body="$(in_box 'cat /tmp/api_body 2>/dev/null' || true)"
if echo "$body" | grep -qi '"ok"[[:space:]]*:[[:space:]]*true' && [[ "$code" =~ ^5 ]]; then
  fail "5xx response body still looks like success (ok:true) — clients will trust it"
else
  ok "error body is not a fake success"
fi

pass "status codes tell the truth"
