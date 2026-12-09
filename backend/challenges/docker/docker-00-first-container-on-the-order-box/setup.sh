#!/usr/bin/env bash
# Pre-pulls alpine and leaves an exited dummy-1 container whose logs list several
# processed batches; the last one is per-session so answers cannot be copied.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/docker.sh"

b1="B-$((RANDOM % 9000 + 1000))-$(printf '%04X' $RANDOM)"
b2="B-$((RANDOM % 9000 + 1000))-$(printf '%04X' $RANDOM)"
last="B-$((RANDOM % 9000 + 1000))-$(printf '%04X' $RANDOM)"

wait_docker
prepull alpine:3.20

box_script <<EOF
docker rm -f dummy-1 old-batch scratchpad hello-once >/dev/null 2>&1 || true
docker run --name dummy-1 alpine:3.20 sh -c '
  echo "starting nightly batch"
  echo "processed batch $b1"
  echo "processed batch $b2"
  echo "processed batch $last"
  echo "done"
' >/dev/null
install -d -m 700 /root/.lab
echo "$last" > /root/.lab/last-batch
rm -rf /home/learner/answers
EOF
fresh_answers
ok "dispatch host ready"
