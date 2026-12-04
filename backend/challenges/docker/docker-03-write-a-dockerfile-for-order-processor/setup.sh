#!/usr/bin/env bash
# Puts the order-svc source in ~/order-svc with an offline wheelhouse
# (boxes have no PyPI), and pre-pulls the base image.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/docker.sh"

wait_docker
prepull python:3.12-slim

in_box 'rm -rf /home/learner/order-svc /home/learner/answers'
box_copy_dir "$DOCKER_ASSETS/order-svc" /home/learner/order-svc
box_script <<'EOF'
cp -r /opt/devsetu/wheelhouse /home/learner/order-svc/wheels
chown -R learner:learner /home/learner/order-svc
EOF
fresh_answers
ok "source in ~/order-svc"
