#!/usr/bin/env bash
# After lab 03's packaging: ~/dispatch is a cluttered working copy (logs, tests,
# bytecode, .env with a live token) and a teammate's Dockerfile has regressed to
# COPY . . before install — slow rebuilds and secrets in the image.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/docker.sh"

key="pk_live_$(printf '%04x%04x%04x' $RANDOM $RANDOM $RANDOM)"

wait_docker
prepull python:3.12-slim

in_box 'rm -rf /home/learner/dispatch /home/learner/dispatch'
box_copy_dir "$DOCKER_ASSETS/dispatch" /home/learner/dispatch
box_script <<EOF
cd /home/learner/dispatch
mkdir -p logs tests __pycache__
seq 1 40000 | awk '{ printf "2026-10-01T09:%02d:00 INFO created ORD-%08X\n", \$1 % 60, \$1 }' > logs/dispatch.log
printf 'def test_health():\n    assert True\n' > tests/test_app.py
head -c 4K /dev/urandom > __pycache__/app.cpython-312.pyc
printf 'DISPATCH_TOKEN=$key\nLOG_LEVEL=DEBUG\n' > .env
cat > Dockerfile <<'DOCKERFILE'
FROM python:3.12-slim

WORKDIR /app

COPY . .
RUN pip install --no-cache-dir -r requirements.txt

ENV APP_VERSION=v1.4
EXPOSE 8000

CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000"]
DOCKERFILE
chown -R learner:learner /home/learner/dispatch
EOF
fresh_answers
ok "~/dispatch ready"
