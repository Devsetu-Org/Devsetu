#!/usr/bin/env bash
# Linux-00: Investigation answers match the live order-svc host.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

answers=/home/learner/answers

answer() {
  local key=$1
  in_box "test -f $answers/$key && cat $answers/$key" 2>/dev/null | sed -e 's/[[:space:]]*$//' || true
}

normalize_csv() {
  sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//' -e 's/[[:space:]]*,[[:space:]]*/,/g' <<<"$1"
}

who="$(in_box 'runuser -u learner -- whoami')"
host="$(in_box 'hostname')"
bearings="$who,$host,/home/learner"
version="$(in_box 'cat /opt/order-svc/.release')"
port="$(in_box "awk -F' *= *' '/^port/ {print \$2}' /etc/order-svc/app.conf")"
biggest="$(in_box 'ls -S /var/log/order-svc | head -1')"

got_bearings="$(normalize_csv "$(answer bearings)")"
got_version="$(answer version)"
got_port="$(answer port)"
got_log="$(answer biggestLog)"

[[ -n "$got_bearings" && -n "$got_version" && -n "$got_port" && -n "$got_log" ]] \
  || fail "Fill every field in the Investigation tab, then Submit"

[[ "$got_bearings" == "$bearings" ]] \
  || fail "Investigation bearings should be whoami, hostname, and pwd, comma-separated (e.g. learner, ip-10-42-3-18.ap-south-1.compute.devsetu, /home/learner)"
ok "bearings"

[[ "$got_version" == "$version" ]] \
  || fail "Investigation release version should match /opt/order-svc/.release"
ok "release version"

[[ "$got_port" == "$port" ]] \
  || fail "Investigation port should match /etc/order-svc/app.conf"
ok "port"

[[ "$got_log" == "$biggest" ]] \
  || fail "Investigation biggest log should be the file name (not the path) under /var/log/order-svc"
ok "biggest log file"

pass "first-shift Investigation matches the order-svc host"
