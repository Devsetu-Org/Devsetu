#!/usr/bin/env bash
# A running shared kitchen container with per-session report format + staging input
# for the evening shift-close job, plus a crashed shift-close with a per-session exit code.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/docker.sh"

report_format="summary-$(printf '%04X' $RANDOM)"
order="ORD-$(printf '%04x%04x' $RANDOM $RANDOM)"
code=$((RANDOM % 50 + 3))

wait_docker
prepull devsetu/kitchen:v1.0 alpine:3.20

box_script <<EOF
# Clear leftovers from earlier labs on this persistent host (e.g. dispatch from Run Dispatch).
docker rm -f kitchen shift-close settlement-job dispatch >/dev/null 2>&1 || true
docker rmi -f quickbyte/dispatch:v0.1 quickbyte/dispatch:v1.0 quickbyte/dispatch:v1.1 \
  quickbyte/dispatch:v1.2 quickbyte/kitchen:v1.0 >/dev/null 2>&1 || true
docker tag devsetu/kitchen:v1.0 quickbyte/kitchen:v1.0
# Drop the mirror source name so learners only see the QuickByte story tag.
docker rmi devsetu/kitchen:v1.0 >/dev/null 2>&1 || true
docker run -d --name kitchen -e REPORT_FORMAT=$report_format \
  quickbyte/kitchen:v1.0 >/dev/null
docker exec kitchen sh -c 'echo "last_accepted=$order count=47" > /tmp/shift-report-input.txt'
docker run --name shift-close alpine:3.20 sh -c \
  'echo "preparing end-of-shift order report"; echo "ERROR: report export timed out" >&2; exit $code' >/dev/null 2>&1 || true
install -d -m 700 /root/.lab
echo $code > /root/.lab/shift-code
docker inspect -f '{{.State.StartedAt}}' kitchen > /root/.lab/started-at
EOF
fresh_answers
ok "kitchen is running"
