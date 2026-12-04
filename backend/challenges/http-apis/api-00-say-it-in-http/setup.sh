#!/usr/bin/env bash
# Plant a black-box HTTP server on :8000 for curl investigation.
# No apt/python — linux-lab has no python3 and lab pods often have no egress.
# Uses bash + OpenBSD nc (already on the image) + jq for JSON checks.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

box_script <<'EOF'
install -d -o learner -g learner -m 755 /home/learner/answers
rm -rf /home/learner/answers/*
install -d -m 755 /opt/http-lab

cat > /opt/http-lab/handler.sh <<'SH'
#!/bin/bash
# One HTTP exchange on stdin/stdout. Paths are case-sensitive.
set -eu
METHOD= REQ_PATH=
IFS= read -r req || exit 0
req=${req%$'\r'}
METHOD=${req%% *}
rest=${req#"$METHOD"}
rest=${rest## }
REQ_PATH=${rest%% *}

CL=0
CT=
while IFS= read -r line; do
  line=${line%$'\r'}
  [[ -z "$line" ]] && break
  key=${line%%:*}
  val=${line#*:}
  val=${val# }
  key_l=$(printf '%s' "$key" | tr '[:upper:]' '[:lower:]')
  case "$key_l" in
    content-length) CL=$val ;;
    content-type) CT=$val ;;
  esac
done

BODY=
if [[ "$CL" =~ ^[0-9]+$ ]] && [[ "$CL" -gt 0 ]]; then
  BODY=$(dd bs=1 count="$CL" 2>/dev/null || true)
fi

ct_main=$(printf '%s' "$CT" | cut -d';' -f1 | tr '[:upper:]' '[:lower:]' | tr -d ' ')
ALLOW='GET, POST, HEAD, OPTIONS'

send() {
  local code=$1 ctype=$2 body=$3 extra=${4:-}
  local len
  len=$(printf '%s' "$body" | wc -c | tr -d ' ')
  printf 'HTTP/1.1 %s\r\n' "$code"
  printf 'Content-Type: %s\r\n' "$ctype"
  printf 'Content-Length: %s\r\n' "$len"
  if [[ -n "$extra" ]]; then
    printf '%s\r\n' "$extra"
  fi
  printf 'Connection: close\r\n'
  printf '\r\n'
  if [[ "$METHOD" != "HEAD" ]]; then
    printf '%s' "$body"
  fi
}

case "$METHOD" in
  GET)
    if [[ "$REQ_PATH" == "/" ]]; then
      send "200 OK" "text/plain; charset=utf-8" "welcome to the http lab"$'\n'
    elif [[ "$REQ_PATH" == "/hello" ]]; then
      send "200 OK" "application/json" '{"msg":"hello"}'$'\n'
    else
      send "404 Not Found" "text/plain; charset=utf-8" "not found"$'\n'
    fi
    ;;
  HEAD)
    if [[ "$REQ_PATH" == "/" ]]; then
      send "200 OK" "text/plain; charset=utf-8" "welcome to the http lab"$'\n'
    else
      send "404 Not Found" "text/plain; charset=utf-8" "not found"$'\n'
    fi
    ;;
  POST)
    if [[ "$REQ_PATH" != "/" ]]; then
      send "404 Not Found" "text/plain; charset=utf-8" "not found"$'\n'
      exit 0
    fi
    if [[ "$ct_main" != "application/json" ]]; then
      send "415 Unsupported Media Type" "application/json" '{"error":"unsupported media type"}'$'\n'
      exit 0
    fi
    json_body=$BODY
    [[ -n "$json_body" ]] || json_body='{}'
    if ! printf '%s' "$json_body" | jq -e . >/dev/null 2>&1; then
      send "400 Bad Request" "application/json" '{"error":"bad json"}'$'\n'
      exit 0
    fi
    send "200 OK" "application/json" '{"ok":true}'$'\n'
    ;;
  PUT)
    send "405 Method Not Allowed" "text/plain; charset=utf-8" "method not allowed"$'\n' "Allow: $ALLOW"
    ;;
  OPTIONS)
    send "204 No Content" "text/plain; charset=utf-8" "" "Allow: $ALLOW"
    ;;
  *)
    send "405 Method Not Allowed" "text/plain; charset=utf-8" "method not allowed"$'\n' "Allow: $ALLOW"
    ;;
esac
SH
chmod 755 /opt/http-lab/handler.sh

cat > /opt/http-lab/server.sh <<'SH'
#!/bin/bash
# Accept loop: OpenBSD nc + single fifo ↔ handler (no python, no apt).
set -eu
PORT=8000
PIPE=/tmp/http-lab.pipe
rm -f "$PIPE"
mkfifo "$PIPE"
while true; do
  nc -l -N 127.0.0.1 "$PORT" <"$PIPE" | /opt/http-lab/handler.sh >"$PIPE" || true
done
SH
chmod 755 /opt/http-lab/server.sh

pkill -f '/opt/http-lab/server.sh' 2>/dev/null || true
pkill -f '/opt/http-lab/server.py' 2>/dev/null || true
pkill -f '/opt/http-lab/handler.sh' 2>/dev/null || true
fuser -k 8000/tcp 2>/dev/null || true
sleep 0.2
nohup /opt/http-lab/server.sh >/var/log/http-lab.log 2>&1 &
ok=0
for i in $(seq 1 40); do
  if curl -sf http://127.0.0.1:8000/ >/dev/null; then
    ok=1
    break
  fi
  sleep 0.25
done
if [[ "$ok" -ne 1 ]]; then
  echo "http-lab server failed to listen on :8000" >&2
  echo "---- /var/log/http-lab.log ----" >&2
  cat /var/log/http-lab.log 2>/dev/null >&2 || true
  exit 1
fi
EOF
ok "http investigation server listening on :8000"
