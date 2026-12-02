#!/usr/bin/env bash
# feature/categories forked from an older main; tip is on origin only.
# Learner starts on main, fetches/checks out the feature, rebases onto current
# main (README conflict), then force-with-lease pushes the rewritten feature.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

BR=feature/categories

ensure_git
fresh_home
set_learner_git_identity
ensure_forge_git_host

{
  git_seed_prelude
  echo "BR=$(printf '%q' "$BR")"
  cat <<'EOF'
base_repo

# Shared ancestor docs both sides will rewrite (creates the rebase conflict).
cat >> README.md <<'MD'

## Categories

TaskBuddy groups tasks into simple categories.
MD
git add README.md
pcommit "Document task categories in README"
seed base-sha "$(git rev-parse HEAD)"

git checkout -q -b "$BR"
cat > src/categories.py <<'PY'
"""Task categories for TaskBuddy (Work / Home / Study)."""

ALLOWED = ("work", "home", "study")


def normalize_category(name: str) -> str:
    key = name.strip().lower()
    return key if key in ALLOWED else "work"
PY
git add src/categories.py
pcommit "Add normalize_category for task categories"

# Rewrite the Categories block — overlaps with main's later README rewrite.
cat > README.md <<'MD'
# TaskBuddy

A simple to-do list app. Add a task, tick it off, delete it.
Built by Ada, Ananya, Rohan, and Meera.

## Task categories

TaskBuddy can filter tasks with `src/categories.py` (`work`, `home`, `study`).
Call `normalize_category` before applying a filter so unknown names fall back to `work`.
MD
git add README.md
pcommit "Document task categories in README"
seed orig-feature-sha "$(git rev-parse HEAD)"
seed categories-hash "$(git rev-parse HEAD:src/categories.py)"

# main moved while the branch sat there
git checkout -q main
sed -i 's/^level = info/level = warn/' config/app.conf
git add config/app.conf
gcommit "Ananya Rao" "ananya@taskbuddy.local" \
  "Raise default log level to warn"
cat >> src/tasks.py <<'PY'


def task_title(name: str) -> str:
    return name.strip().title()
PY
# Same ## Categories region the feature rewrote — rebase will stop here.
cat > README.md <<'MD'
# TaskBuddy

A simple to-do list app. Add a task, tick it off, delete it.
Built by Ada, Ananya, Rohan, and Meera.

## Categories

Task titles are normalized with `task_title` in `src/tasks.py` (title case).
MD
git add src/tasks.py README.md
gcommit "Ananya Rao" "ananya@taskbuddy.local" \
  "Add task_title helper for list display"
seed main-sha "$(git rev-parse HEAD)"
seed conf-hash "$(git rev-parse HEAD:config/app.conf)"
seed tasks-hash "$(git rev-parse HEAD:src/tasks.py)"

# Phrases the resolved README must keep (both sides' useful docs).
seed readme-categories-phrase "src/categories.py"
seed readme-title-phrase "task_title"

# Squad remote gets advanced main + the pre-rebase feature tip. Learner starts on
# main with no local feature — must fetch and check out origin/$BR first.
attach_remote
git push "$REMOTE" "main:refs/heads/main"
git push "$REMOTE" "$BR:refs/heads/$BR"
chown -R learner:learner "$REMOTE"

advanced="$(cat "$SEED/main-sha")"
feature_tip="$(cat "$SEED/orig-feature-sha")"

git checkout -q main
git branch -D "$BR"
git update-ref "refs/remotes/origin/main" "$advanced"
git update-ref -d "refs/remotes/origin/$BR" 2>/dev/null || true
git config --unset "branch.$BR.remote" 2>/dev/null || true
git config --unset "branch.$BR.merge" 2>/dev/null || true

[[ "$(git rev-parse --abbrev-ref HEAD)" == "main" ]]
[[ "$(git rev-parse main)" == "$advanced" ]]
! git show-ref --verify --quiet "refs/heads/$BR"
! git show-ref --verify --quiet "refs/remotes/origin/$BR"
[[ "$(git -C "$REMOTE" rev-parse refs/heads/main)" == "$advanced" ]]
[[ "$(git -C "$REMOTE" rev-parse "refs/heads/$BR")" == "$feature_tip" ]]
git remote get-url origin >/dev/null

seed_finish
EOF
} | box_script

box_ok "test -d /home/learner/taskbuddy/.git" \
  || { fail "setup did not plant ~/taskbuddy"; exit 1; }
box_ok "test -d /srv/git/taskbuddy.git" \
  || { fail "setup did not plant the team remote"; exit 1; }

ok "taskbuddy planted: fetch $BR from origin, rebase onto main (README conflict), force-with-lease push"
