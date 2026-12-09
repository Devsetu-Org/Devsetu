#!/usr/bin/env bash
# A kitchen image with an (old, now revoked) API key baked in with ENV, and a
# ~/kitchen Compose project that passes the new key as a plain environment variable.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/docker.sh"

old="pk_live_$(printf '%04x%04x%04x' $RANDOM $RANDOM $RANDOM)"
new="pk_live_$(printf '%04x%04x%04x' $RANDOM $RANDOM $RANDOM)"

wait_docker
prepull devsetu/kitchen:v1.1

box_script <<EOF
rm -rf /home/learner/kitchen /home/learner/payments /tmp/leaky
docker rm -f kitchen >/dev/null 2>&1 || true
docker rmi -f quickbyte/kitchen:1.1-hotfix >/dev/null 2>&1 || true
docker tag devsetu/kitchen:v1.1 quickbyte/kitchen:v1.1
mkdir -p /tmp/leaky
cat > /tmp/leaky/Dockerfile <<'DOCKERFILE'
FROM quickbyte/kitchen:v1.1
ENV PAYMENT_API_KEY=$old
LABEL com.quickbyte.note="hotfix build, do not ship"
DOCKERFILE
docker build -q -t quickbyte/kitchen:1.1-hotfix /tmp/leaky >/dev/null
rm -rf /tmp/leaky

install -d -o learner -g learner /home/learner/kitchen /home/learner/kitchen/secrets
printf '%s\n' "$new" > /home/learner/kitchen/secrets/payment_api_key.txt
chmod 644 /home/learner/kitchen/secrets/payment_api_key.txt
cat > /home/learner/kitchen/compose.yaml <<'YAML'
services:
  kitchen:
    image: quickbyte/kitchen:1.1-hotfix
    restart: unless-stopped
    environment:
      - PAYMENT_API_KEY=$new
YAML
chown -R learner:learner /home/learner/kitchen
install -d -m 700 /root/.lab
printf '%s %s\n' "$old" "$new" > /root/.lab/keys
EOF
fresh_answers
ok "~/kitchen ready"
