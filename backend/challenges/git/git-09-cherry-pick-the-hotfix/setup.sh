#!/usr/bin/env bash
# Empty-list crash on version 1.0: release/1.0 already has a bad temporary
# list_page_size; Meera's correct HOTFIX sits on main above unreleased
# streaks work. Cherry-picking the HOTFIX onto release conflicts in src/tasks.py
# — learner keeps the safe clamp, finishes the pick, pushes release. Start on main.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

batch="$((50 + RANDOM % 50))"   # 50–99
R=release/1.0

ensure_git
fresh_home
ensure_answers
set_learner_git_identity
ensure_forge_git_host

{
  git_seed_prelude
  echo "batch=$batch"
  echo "R=$(printf '%q' "$R")"
  cat <<'EOF'
base_repo
echo "1.0.0" > VERSION
git add VERSION
pcommit "Release 1.0.0"
git branch "$R"

# Release line already got a poor temporary hot-patch (same region the real fix touches).
git checkout -q "$R"
cat >> src/tasks.py <<'PY'


def list_page_size(task_count: int) -> int:
    """Temporary list helper (release hot-patch — no empty-list guard)."""
    return task_count
PY
git add src/tasks.py
gcommit "Ananya Rao" "ananya@taskbuddy.local" \
  "Patch: temporary list_page_size for empty lists"
seed release-sha "$(git rev-parse HEAD)"
seed release-readme-hash "$(git rev-parse HEAD:README.md)"

# main carries unreleased work… then the production-safe HOTFIX on top
git checkout -q main
cat > src/streaks.py <<'PY'
"""Task streaks (unreleased, not in 1.0)."""


def current_streak(days: int) -> int:
    return max(0, days)
PY
git add src/streaks.py
pcommit "Add task streak helper"
cat >> README.md <<'MD'

## Streaks

TaskBuddy will show a daily completion streak (next release).
MD
git add README.md
pcommit "Document upcoming streaks section in README"

# Correct clamp — overlaps release's temporary helper → cherry-pick conflict
cat >> src/tasks.py <<PY


def list_page_size(task_count: int) -> int:
    """Clamp list page size so an empty task list cannot crash version 1.0."""
    if task_count <= 0:
        return 1
    return min(task_count, $batch)
PY
git add src/tasks.py
pcommit "HOTFIX: clamp list page size on empty task lists"
seed hotfix-sha "$(git rev-parse HEAD)"
seed main-sha "$(git rev-parse HEAD)"
seed tasks-hash "$(git rev-parse HEAD:src/tasks.py)"
seed batch "$batch"

# Squad remote gets main tip (hotfix + streaks) and the patched release tip.
attach_remote
git push "$REMOTE" "main:refs/heads/main"
git push "$REMOTE" "$R:refs/heads/$R"
chown -R learner:learner "$REMOTE"

main_tip="$(cat "$SEED/main-sha")"
rel_tip="$(cat "$SEED/release-sha")"

git checkout -q main
git update-ref "refs/remotes/origin/main" "$main_tip"
git update-ref "refs/remotes/origin/$R" "$rel_tip"
git config "branch.$R.remote" origin
git config "branch.$R.merge" "refs/heads/$R"

# Learner starts on main — sees the hotfix sitting above streaks work.
[[ "$(git rev-parse --abbrev-ref HEAD)" == "main" ]]
[[ "$(git rev-parse main)" == "$main_tip" ]]
[[ "$(git rev-parse "$R")" == "$rel_tip" ]]
[[ "$(git -C "$REMOTE" rev-parse refs/heads/main)" == "$main_tip" ]]
[[ "$(git -C "$REMOTE" rev-parse "refs/heads/$R")" == "$rel_tip" ]]
git remote get-url origin >/dev/null

seed_finish
EOF
} | box_script

box_ok "test -d /home/learner/taskbuddy/.git" \
  || { fail "setup did not plant ~/taskbuddy"; exit 1; }
box_ok "test -d /srv/git/taskbuddy.git" \
  || { fail "setup did not plant the team remote"; exit 1; }

ok "taskbuddy planted: naive list helper on $R; HOTFIX on main above streaks — cherry-pick conflicts in tasks.py (batch=${batch})"
