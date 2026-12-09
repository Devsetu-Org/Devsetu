#!/usr/bin/env bash
# kitchen running the way it was "made to work": as root, extra capabilities,
# writable root filesystem, published on every interface.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/docker.sh"

wait_docker
prepull devsetu/kitchen:v1.1

box_script <<'EOF'
docker rm -f kitchen >/dev/null 2>&1 || true
docker run -d --name kitchen --user 0 --cap-add NET_ADMIN --cap-add SYS_PTRACE \
  -p 8001:8000 devsetu/kitchen:v1.1 >/dev/null
EOF
fresh_answers
ok "kitchen is running"
