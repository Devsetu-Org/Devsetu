#!/usr/bin/env bash
# main moved past v1.0.0. Learner annotates + pushes v2.0.0 on current main tip,
# and cuts hotfix/1.0.1 from v1.0.0, lands a real patch commit, pushes it.
# Leave main tip alone.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_git
fresh_home
set_learner_git_identity
ensure_forge_git_host

{
  git_seed_prelude
  cat <<'EOF'
base_repo

# 1.0.0 ships with a broken health-check interval (0 = never runs)
cat >> config/app.conf <<'CONF'

[health]
check_interval_seconds = 0
CONF
echo "1.0.0" > VERSION
git add VERSION config/app.conf
pcommit "Release 1.0.0"
seed v100-sha "$(git rev-parse HEAD)"
seed health-broken "$(git rev-parse HEAD:config/app.conf)"
# Annotated tags need tagger identity; commits use -c, but bare `git tag -a` does not.
g tag -a v1.0.0 -m "taskbuddy 1.0.0"

# main moved on — 2.0 features already landed, not tagged yet
mkdir -p src
cat > src/task_search.py <<'PY'
"""Task search helpers shipped in TaskBuddy 2.0."""


def search_tasks(query: str) -> list[str]:
    q = (query or "").strip().lower()
    return [q] if q else []
PY
git add src/task_search.py
pcommit "Add task search helper for 2.0"
cat > src/list_export.py <<'PY'
"""List export helpers shipped in TaskBuddy 2.0."""


def export_format() -> str:
    return "csv"
PY
git add src/list_export.py
pcommit "Add list export helper for 2.0"
echo "2.0.0" > VERSION
git add VERSION
pcommit "Bump VERSION to 2.0.0"
seed main-sha "$(git rev-parse HEAD)"
seed v200-target "$(git rev-parse HEAD)"

attach_remote
git push "$REMOTE" "main:refs/heads/main"
git push "$REMOTE" "refs/tags/v1.0.0:refs/tags/v1.0.0"

seed_finish
EOF
} | box_script

write_seed patch-health-interval 60
write_seed patch-version 1.0.1

ok "taskbuddy planted: v1.0.0 tagged (health=0); main at 2.0.0 untagged — tag v2.0.0 + patch on hotfix/1.0.1"
