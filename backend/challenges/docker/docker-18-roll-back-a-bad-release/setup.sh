#!/usr/bin/env bash
# Two dispatch releases on the box: 1.7 (good) and 1.8, which binds uvicorn to
# 127.0.0.1 inside the container so nothing outside it can connect. latest -> 1.8, and
# dispatch runs :latest.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/docker.sh"

wait_docker
prepull devsetu/dispatch:v1.2

box_script <<'EOF'
docker rm -f dispatch >/dev/null 2>&1 || true
docker rmi -f quickbyte/dispatch:1.7 quickbyte/dispatch:1.8 quickbyte/dispatch:latest >/dev/null 2>&1 || true
rm -rf /tmp/rel && mkdir -p /tmp/rel/1.7 /tmp/rel/1.8
cat > /tmp/rel/1.7/Dockerfile <<'DOCKERFILE'
FROM devsetu/dispatch:v1.2
ENV APP_VERSION=v1.7
LABEL org.opencontainers.image.version="1.7" com.quickbyte.change="faster order IDs"
DOCKERFILE
cat > /tmp/rel/1.8/Dockerfile <<'DOCKERFILE'
FROM devsetu/dispatch:v1.2
ENV APP_VERSION=v1.8
LABEL org.opencontainers.image.version="1.8" com.quickbyte.change="harden uvicorn bind"
CMD ["uvicorn", "app:app", "--host", "127.0.0.1", "--port", "8000"]
DOCKERFILE
docker build -q -t quickbyte/dispatch:1.7 /tmp/rel/1.7 >/dev/null
docker build -q -t quickbyte/dispatch:1.8 -t quickbyte/dispatch:latest /tmp/rel/1.8 >/dev/null
rm -rf /tmp/rel
docker run -d --name dispatch --restart unless-stopped -p 8080:8000 quickbyte/dispatch:latest >/dev/null
EOF
fresh_answers
ok "dispatch is running :latest"
