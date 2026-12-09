#!/usr/bin/env bash
# dispatch and kitchen on the default bridge, where containers can only
# reach each other by IP.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/docker.sh"

wait_docker
prepull devsetu/dispatch:v1.2 devsetu/kitchen:v1.1 devsetu/notification-service:v1.1

box_script <<'EOF'
docker rm -f dispatch kitchen notification-service >/dev/null 2>&1 || true
docker network rm quickbyte-net >/dev/null 2>&1 || true
docker run -d --name kitchen devsetu/kitchen:v1.1 >/dev/null
docker run -d --name dispatch -p 8080:8000 devsetu/dispatch:v1.2 >/dev/null
EOF
fresh_answers
ok "dispatch and kitchen are running"
