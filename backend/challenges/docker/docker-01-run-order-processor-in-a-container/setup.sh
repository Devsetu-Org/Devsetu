#!/usr/bin/env bash
# Leaves a stale, never-started dispatch v0.1 container holding the name the
# learner needs. v1.0 is tagged locally so they do not need registry pull.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/docker.sh"

wait_docker
prepull devsetu/dispatch:v1.0

box_script <<'EOF'
docker rm -f dispatch >/dev/null 2>&1 || true
docker rmi -f quickbyte/dispatch:v0.1 quickbyte/dispatch:v1.0 >/dev/null 2>&1 || true
docker tag devsetu/dispatch:v1.0 quickbyte/dispatch:v1.0
# Early POC tag for the leftover create — same bits, different name so the story fits.
docker tag devsetu/dispatch:v1.0 quickbyte/dispatch:v0.1
# Drop the mirror source name so learners only see the QuickByte story tags.
docker rmi devsetu/dispatch:v1.0 >/dev/null 2>&1 || true
docker create --name dispatch -p 8080:8000 quickbyte/dispatch:v0.1 >/dev/null
rm -rf /home/learner/answers
EOF
fresh_answers
ok "dispatch host ready"
