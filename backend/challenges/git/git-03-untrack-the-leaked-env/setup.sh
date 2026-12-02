#!/usr/bin/env bash
# Ch1 max-tasks subplot: fix/max-tasks already has the three fix commits,
# then a mistaken .env.local for local reminder testing. Untrack + ignore + push.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

BR=fix/max-tasks

ensure_git
fresh_home
set_learner_git_identity
ensure_forge_git_host

{
  git_seed_prelude
  echo "BR=$(printf '%q' "$BR")"
  cat <<'EOF'
base_repo

# Same broken main as labs 2 and 4.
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
seed branch-base "$(git rev-parse main)"
attach_remote

# Lab-2 style fix already on the branch.
git switch -c "$BR"

sed -i 's/^max_tasks = 0$/max_tasks = 100/' config/app.conf
git add config/app.conf
acommit "Restore max tasks to 100 so friends can add items"

cat >> README.md <<'MD'

## Running locally

```bash
python3 src/main.py
```

The app prints a one-line banner when TaskBuddy is ready.
MD
git add README.md
acommit "Document how to run TaskBuddy locally"

cat > src/main.py <<'PY'
"""TaskBuddy entrypoint (stub for git labs)."""

VERSION = "0.2.0"


def main() -> None:
    print(f"TaskBuddy {VERSION} ready")


if __name__ == "__main__":
    main()
PY
git add src/main.py
acommit "Add version constant and print it in the banner"

# Mistaken local override while testing email reminders on the laptop.
cat > .env.local <<'ENV'
# DO NOT COMMIT — local overrides while testing email reminders
TASKBUDDY_EMAIL_PASSWORD=tb_test_9f3c2a1b8e7d6c5a
REMINDER_DEBUG=1
ENV
git add .env.local
acommit "Add local env overrides for reminder debug"

mkdir -p .cache
echo "tmp" > .cache/tasks.json

seed tip-before "$(git rev-parse HEAD)"
seed leaked-blob "$(git rev-parse HEAD:.env.local)"

git push "$REMOTE" "main:refs/heads/main"
git push "$REMOTE" "$BR:refs/heads/$BR"
git update-ref "refs/remotes/origin/$BR" "$(git rev-parse HEAD)"
git config "branch.$BR.remote" origin
git config "branch.$BR.merge" "refs/heads/$BR"

seed_finish
EOF
} | box_script

ok "fix/max-tasks planted with max-tasks fix commits + leaked .env.local; untrack + ignore + push"
