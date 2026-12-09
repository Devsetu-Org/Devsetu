#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/docker.sh"

wait_docker

container_exists kitchen || fail "no container named kitchen — it must keep running (Reset to start over)"
[[ "$(inspect kitchen '{{.Config.Image}}')" == quickbyte/kitchen:v1.0 ]] \
  || fail "kitchen must run quickbyte/kitchen:v1.0 (got $(inspect kitchen '{{.Config.Image}}'))"
ok "kitchen image"

[[ -n "$(answer report-format)" ]] || fail "Fill every field in the Investigation tab, then Submit"
[[ "$(answer report-format)" == "$(container_env kitchen REPORT_FORMAT)" ]] \
  || fail "Investigation report-format is not kitchen's REPORT_FORMAT (docker inspect, or docker exec … env)"
ok "report format"

[[ -n "$(answer kitchen-ip)" ]] || fail "Fill every field in the Investigation tab, then Submit"
[[ "$(answer kitchen-ip)" == "$(inspect kitchen '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}')" ]] \
  || fail "Investigation kitchen-ip is not kitchen's IP address (docker inspect kitchen)"
ok "IP address"

[[ -n "$(answer report-input)" ]] || fail "Fill every field in the Investigation tab, then Submit"
[[ "$(answer report-input)" == "$(dk exec kitchen cat /tmp/shift-report-input.txt)" ]] \
  || fail "Investigation report-input doesn't match /tmp/shift-report-input.txt inside kitchen (docker exec kitchen cat …)"
ok "report input"

[[ "$(container_state kitchen)" == running ]] || fail "kitchen is not running (docker start kitchen)"
[[ "$(inspect kitchen '{{.State.StartedAt}}')" != "$(in_box 'cat /root/.lab/started-at')" ]] \
  || fail "kitchen has not been restarted since the lab started"
ok "kitchen restarted and running"

[[ -n "$(answer shift-exit-code)" ]] || fail "Fill every field in the Investigation tab, then Submit"
[[ "$(answer shift-exit-code)" == "$(in_box 'cat /root/.lab/shift-code 2>/dev/null' || true)" ]] \
  || fail "Investigation shift-exit-code is not the code shift-close exited with (docker ps -a, or docker inspect)"
ok "exit code"

! container_exists shift-close || fail "remove shift-close once you've recorded its exit code"
ok "shift-close removed"

pass "you can look inside, restart and clean up containers"
