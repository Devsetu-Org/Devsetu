#!/usr/bin/env bash
# ~/dispatch with the clean Dockerfile from your rebuild work, which still runs the app as root.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/docker.sh"

wait_docker
prepull python:3.12-slim

in_box 'rm -rf /home/learner/dispatch /home/learner/dispatch'
box_copy_dir "$DOCKER_ASSETS/dispatch" /home/learner/dispatch
box_script <<'EOF'
docker rm -f kitchen shift-close settlement-job dispatch op-16 op-14 >/dev/null 2>&1 || true
docker rmi -f quickbyte/dispatch:1.5 >/dev/null 2>&1 || true
cd /home/learner/dispatch
printf '.git\n.env\nlogs\ntests\n__pycache__\n*.pyc\nDockerfile\n.dockerignore\n' > .dockerignore
cat > Dockerfile <<'DOCKERFILE'
FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app.py .

ENV APP_VERSION=v1.5
EXPOSE 8000

CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000"]
DOCKERFILE
chown -R learner:learner /home/learner/dispatch
EOF
fresh_answers
ok "~/dispatch ready"
