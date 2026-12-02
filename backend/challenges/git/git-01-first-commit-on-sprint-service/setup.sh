#!/usr/bin/env bash
# Squad git host git.taskbuddy.local (loopback via /etc/hosts + local sshd)
# serves the bare repo over SSH. Learner clones, flips two feature switches,
# commits, and pushes to main. Nothing is planted under ~/taskbuddy.
# Ticket copy lives in the UI Description tab.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

# Fixed feature keys the learner must turn on (must match pack description).
flag_a=edit_tasks
flag_b=delete_tasks

ensure_git
fresh_home
clear_learner_git_identity
ensure_forge_git_host

{
  git_seed_prelude
  cat <<'EOF'
base_repo
seed base-sha "$(git rev-parse HEAD)"
seed seed-commits "$(git rev-list --count HEAD)"
publish_remote
# L1 only: learner must push to main. Later labs deny direct main pushes.
ALLOW_PUSH_MAIN=1 seed_finish
EOF
} | box_script

write_seed rollout-flag-a "$flag_a"
write_seed rollout-flag-b "$flag_b"

ok "squad host $GIT_HOST ready; taskbuddy remote published (turn on: ${flag_a}, ${flag_b})"
