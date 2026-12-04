#!/usr/bin/env bash
# Grade Investigation answers from curl against the planted :8000 server.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

answers=/home/learner/answers

answer() {
  local key=$1
  in_box "test -f $answers/$key && cat $answers/$key" 2>/dev/null | sed -e 's/[[:space:]]*$//' || true
}

norm() {
  printf '%s' "$1" | tr '[:upper:]' '[:lower:]' | tr -s '[:space:]' ' ' | sed -e 's/^ //' -e 's/ $//'
}

got_get="$(norm "$(answer get-status)")"
got_post_no="$(norm "$(answer post-no-content-type)")"
got_post_yes="$(norm "$(answer post-with-json)")"
got_case="$(norm "$(answer path-case)")"
got_put="$(norm "$(answer put-status)")"
got_allow="$(norm "$(answer allow-header)")"
got_req_line="$(norm "$(answer http-part-request-line)")"
got_header="$(norm "$(answer http-part-header)")"
got_status_line="$(norm "$(answer http-part-status-line)")"
got_ctype="$(norm "$(answer http-part-content-type)")"

[[ -n "$got_get" && -n "$got_post_no" && -n "$got_post_yes" && -n "$got_case" && -n "$got_put" && -n "$got_allow" \
  && -n "$got_req_line" && -n "$got_header" && -n "$got_status_line" && -n "$got_ctype" ]] \
  || fail "Fill every field in the Investigation tab, then Submit"

echo "$got_get" | grep -Eq '(^|[[:space:]])200([[:space:]]|$)|http/1\.[01][[:space:]]+200' \
  || fail "GET / should record status 200 (from curl -v)"
ok "GET status"

echo "$got_post_no" | grep -Eq '415' \
  || fail "POST without Content-Type: application/json should be 415 — compare both POSTs"
ok "POST without Content-Type"

echo "$got_post_yes" | grep -Eq '(^|[[:space:]])200([[:space:]]|$)|http/1\.[01][[:space:]]+200' \
  || fail "POST with Content-Type: application/json should be 200"
ok "POST with JSON Content-Type"

echo "$got_case" | grep -Eq '^(no|n)$' \
  || fail "Are /hello and /HELLO the same resource? Answer NO"
ok "path case"

echo "$got_put" | grep -Eq '405' \
  || fail "PUT / should record status 405"
ok "PUT status"

if echo "$got_allow" | grep -Eq 'allow'; then
  ok "Allow header"
elif echo "$got_allow" | grep -Eq 'get' && echo "$got_allow" | grep -Eq 'post'; then
  ok "Allow header (methods listed)"
else
  fail "Name the Allow response header (it lists methods the server accepts)"
fi

[[ "$got_req_line" == "method-path-version" ]] \
  || fail "Request line: method, path, and HTTP version"
ok "request line"

[[ "$got_header" == "metadata" ]] \
  || fail "Request header: metadata about the message"
ok "request header"

[[ "$got_status_line" == "outcome" ]] \
  || fail "Status line: outcome of the request"
ok "status line"

[[ "$got_ctype" == "how-to-parse" ]] \
  || fail "Content-Type: how to parse the message body"
ok "Content-Type"

pass "api-00 Investigation matches the black-box server on :8000"
