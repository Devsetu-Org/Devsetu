#!/usr/bin/env bash
# 20 commits; exactly one flips BUG=0 to BUG=1 in status.env. Learner bisects and records the culprit.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

# which of the 18 filler commits (1..18) introduces the bug — somewhere in the middle
bad_n="$((6 + RANDOM % 9))"   # 6..14

ensure_git
fresh_home
ensure_answers
set_learner_git_identity

{
  git_seed_prelude
  echo "bad_n=$bad_n"
  cat <<'EOF'
base_repo 3000

cat > status.env <<'ENV'
# runtime flags consumed by TaskBuddy's basic-functionality check
BUG=0
REGION=local
ENV
cat > check.sh <<'SH'
#!/bin/sh
# TaskBuddy smoke check: exit 0 when basic functionality works, 1 when status.env has BUG=1.
cd "$(dirname "$0")" || exit 2
if grep -q '^BUG=1' status.env; then
  echo "FAIL: BUG=1 in status.env — basic functionality is broken"
  exit 1
fi
echo "OK: all basic functionality is working"
exit 0
SH
chmod +x check.sh
git add status.env check.sh
pcommit "Add TaskBuddy smoke flags and check script"
git tag v1.0
seed good-sha "$(git rev-parse HEAD)"

subjects=(
  "Add changelog entry for reminder retries"
  "Log task id on reminder failure"
  "Bump default page size for the task list"
  "Document repeat-tasks in the changelog"
  "Rename internal reminder helper"
  "Add changelog entry for due-soon digests"
  "Cache task list lookups for 60 seconds"
  "Tidy reminder defaults and update changelog"
  "Add changelog entry for completed-task badges"
  "Handle empty list in morning digest"
  "Add changelog entry for overdue alerts"
  "Shorten idle session timeout"
  "Improve error message for save decline"
  "Add changelog entry for list WIP limits"
  "Reorder imports in main"
  "Add changelog entry for capacity tip"
  "Trim whitespace in task titles"
  "Add changelog entry for mention links"
)
authors=(
  "Meera Kapoor|meera@taskbuddy.local"
  "Rohan Desai|rohan@taskbuddy.local"
  "Ananya|ananya@taskbuddy.local"
  "Ada Learner|ada@taskbuddy.local"
)
for i in $(seq 1 18); do
  idx=$((i - 1))
  echo "- change $i: ${subjects[$idx]}" >> CHANGELOG.md
  echo "# touched in change $i" >> src/main.py
  if [ "$i" -eq "$bad_n" ]; then
    sed -i 's/^BUG=0/BUG=1/' status.env
    git add status.env
  fi
  git add CHANGELOG.md src/main.py
  a="${authors[$((i % 4))]}"
  gcommit "${a%%|*}" "${a##*|}" "${subjects[$idx]}"
  if [ "$i" -eq "$bad_n" ]; then seed bad-sha "$(git rev-parse HEAD)"; fi
done
seed main-sha "$(git rev-parse HEAD)"
seed seed-commits "$(git rev-list --count HEAD)"
seed_finish
EOF
} | box_script

ok "taskbuddy planted with 20 commits and one hidden breaking commit"
