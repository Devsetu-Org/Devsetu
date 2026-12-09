#!/usr/bin/env bash
# Puts the dispatch source in ~/dispatch and pre-pulls the base image.
# Python deps install at build time from the in-cluster PyPI-style mirror.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/docker.sh"

wait_docker
prepull python:3.12-slim

in_box 'rm -rf /home/learner/dispatch /home/learner/dispatch /home/learner/answers'
box_copy_dir "$DOCKER_ASSETS/dispatch" /home/learner/dispatch
box_script <<'EOF'
# Clear leftovers from earlier labs on this persistent host.
docker rm -f kitchen shift-close settlement-job dispatch op-13 >/dev/null 2>&1 || true
docker rmi -f quickbyte/dispatch:1.3 >/dev/null 2>&1 || true
chown -R learner:learner /home/learner/dispatch
EOF
fresh_answers
ok "source in ~/dispatch"
