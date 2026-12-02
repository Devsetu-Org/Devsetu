#!/usr/bin/env bash
# Bad max_tasks committed on main; forge remote tracks that tip. Working tree already
# holds the three-file fix. Learner opens fix/max-tasks, lands three atomic
# commits, pushes the branch, and leaves main alone.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_git
fresh_home
set_learner_git_identity
ensure_forge_git_host

{
  git_seed_prelude
  cat <<'EOF'
base_repo
# Bug on main: nobody can add any tasks.
sed -i 's/^max_tasks = 100$/max_tasks = 0/' config/app.conf
git add config/app.conf
pcommit "Temporarily set max_tasks to 0 for maintenance experiment"

cat >> README.md <<'MD'

## Branching

Never commit fixes straight to `main`. Open a branch, fix there, then review.
MD
git add README.md
pcommit "Document the branching rule in README"

seed main-sha "$(git rev-parse main)"
seed base-sha "$(git rev-parse HEAD)"
seed seed-commits "$(git rev-list --count main)"

# Team remote matches main tip; worktree stays so the learner can branch and push.
attach_remote

# --- uncommitted mega-diff: config fix + README + banner ---
sed -i 's/^max_tasks = 0$/max_tasks = 100/' config/app.conf

cat >> README.md <<'MD'

## Running locally

```bash
python3 src/main.py
```

The app prints a one-line banner when TaskBuddy is ready.
MD

cat > src/main.py <<'PY'
"""TaskBuddy entrypoint (stub for git labs)."""

VERSION = "0.2.0"


def main() -> None:
    print(f"TaskBuddy {VERSION} ready")


if __name__ == "__main__":
    main()
PY

seed hash-config "$(git hash-object config/app.conf)"
seed hash-readme "$(git hash-object README.md)"
seed hash-main "$(git hash-object src/main.py)"

# Verify while still root-owned (after seed_finish, root git hits dubious ownership).
[[ -d "$REPO/.git" ]] || { echo "setup bug: $REPO missing after seed" >&2; exit 1; }
git -C "$REPO" remote get-url origin >/dev/null
[[ -d "$REMOTE" ]] || { echo "setup bug: bare remote $REMOTE missing" >&2; exit 1; }

seed_finish
EOF
} | box_script

box_ok "test -d /home/learner/taskbuddy/.git" \
  || { fail "setup did not plant ~/taskbuddy — reset the lab"; exit 1; }
box_ok "test -d /srv/git/taskbuddy.git" \
  || { fail "setup did not plant the team remote — reset the lab"; exit 1; }

ok "taskbuddy planted with squad remote + three-file uncommitted fix"
