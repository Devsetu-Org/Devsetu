#!/usr/bin/env bash
# Learner was on a private feature tip, committed, then `git reset --hard HEAD~1`
# before pushing. Recover onto the feature, then push for review — leave main alone.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

BR=feature/repeat-tasks
stale="$((5 + RANDOM % 20))"   # hours before a due task repeats (seeded into file)

ensure_git
fresh_home
set_learner_git_identity
ensure_forge_git_host

{
  git_seed_prelude
  echo "stale=$stale"
  echo "BR=$(printf '%q' "$BR")"
  cat <<'EOF'
base_repo 3000

cat > src/lists.py <<'PY'
"""Named task lists for TaskBuddy."""

LISTS = ("personal", "school", "chores")
PY
git add src/lists.py
pcommit "Add named task lists"
seed main-sha "$(git rev-parse HEAD)"
seed seed-commits "$(git rev-list --count HEAD)"

# Feature tip — afternoon's work (and the accident) live here; never pushed the repeat helper.
git switch -c "$BR"

cat > src/repeat_tasks.py <<PY
"""Repeat finished tasks on a daily schedule so nothing falls off the list."""

REPEAT_EVERY_HOURS = $stale
SOURCE_STATUS = "done"
TARGET_STATUS = "todo"


def should_repeat(hours_since_done: int) -> bool:
    return hours_since_done >= REPEAT_EVERY_HOURS
PY
git add src/repeat_tasks.py
acommit "Add repeat tasks daily helper"
seed lost-sha "$(git rev-parse HEAD)"
seed automate-hash "$(git rev-parse HEAD:src/repeat_tasks.py)"

# Accident before push — rewind local feature only.
tick
git -c user.name="Ada Learner" -c user.email="ada@taskbuddy.local" reset -q --hard HEAD~1

# Remote sees main + feature at the post-reset tip (no repeat helper on origin yet).
attach_remote
git push "$REMOTE" "main:refs/heads/main"
git push "$REMOTE" "$BR:refs/heads/$BR"

seed_finish
EOF
} | box_script

write_seed stale-hours "$stale"
write_seed feature-branch "$BR"

ok "taskbuddy planted on $BR; repeat-tasks lost locally — recover, then push for review (every=${stale}h)"
