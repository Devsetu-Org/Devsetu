#!/usr/bin/env bash
# You and Meera each own a branch for share-a-list. Meera finished
# feature/share-list-meera (code + README) and pushed first. You are
# on feature/share-list-ada with your own code + README. Fetch her branch,
# merge (or rebase) into yours — README conflicts; code files do not — then push
# your branch. Leave main alone.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ADA=feature/share-list-ada
MEERA=feature/share-list-meera

ensure_git
fresh_home
set_learner_git_identity
ensure_forge_git_host

{
  git_seed_prelude
  echo "ADA=$(printf '%q' "$ADA")"
  echo "MEERA=$(printf '%q' "$MEERA")"
  cat <<'EOF'
base_repo

cat >> config/app.conf <<'CONF'

[share]
share_link_ttl_hours = 24
redeem_code_length = 8
CONF
git add config/app.conf
pcommit "Add share-list defaults"
seed main-sha "$(git rev-parse HEAD)"

# Meera's finished branch: redeem audit helper + README note (on origin only).
git switch -c "$MEERA"
cat > src/share_audit.py <<'PY'
"""Audit helpers for share-list redeem attempts."""


def redeem_attempt_key(code: str, list_id: str) -> str:
    return f"{list_id}:{code.strip().upper()}"
PY
git add src/share_audit.py
gcommit "Meera Kapoor" "meera@taskbuddy.local" "Add share redeem audit helper"

cat >> README.md <<'MD'

## Share a list

Redeem codes are eight characters. Share links use /share/redeem/<code>.
MD
git add README.md
gcommit "Meera Kapoor" "meera@taskbuddy.local" "Document share redeem paths in README"
seed meera-tip "$(git rev-parse HEAD)"
seed meera-audit-hash "$(git rev-parse HEAD:src/share_audit.py)"
seed meera-readme "$(git rev-parse HEAD:README.md)"

attach_remote
git push "$REMOTE" "main:refs/heads/main"
git push "$REMOTE" "$MEERA:refs/heads/$MEERA"
chown -R learner:learner "$REMOTE"

# Drop local Meera branch — tip stays on origin only until the learner fetches.
git switch main
git branch -D "$MEERA"
git update-ref -d "refs/remotes/origin/$MEERA" 2>/dev/null || true

# Your branch from the same main tip: share path helper + divergent README.
git switch -c "$ADA"
cat > src/share.py <<'PY'
"""Share-a-list helpers for TaskBuddy."""


def share_link_path(code: str) -> str:
    return f"/share/r/{code}"
PY
git add src/share.py
acommit "Add share link path helper"

cat >> README.md <<'MD'

## Share a list

Share redeem lives under /share/r/<code> while the Share pending message is in progress.
MD
git add README.md
acommit "Draft share redeem docs for Share pending message"
seed ada-tip "$(git rev-parse HEAD)"
seed ada-share-hash "$(git rev-parse HEAD:src/share.py)"
seed ada-readme "$(git rev-parse HEAD:README.md)"

# No local/tracking Meera refs — learner must fetch to see her branch.
git update-ref "refs/remotes/origin/main" "$(cat "$SEED/main-sha")"
git update-ref -d "refs/remotes/origin/$MEERA" 2>/dev/null || true
git update-ref -d "refs/remotes/origin/$ADA" 2>/dev/null || true

[[ "$(git rev-parse --abbrev-ref HEAD)" == "$ADA" ]]
! git show-ref --verify --quiet "refs/heads/$MEERA"
! git show-ref --verify --quiet "refs/remotes/origin/$MEERA"
[[ "$(git -C "$REMOTE" rev-parse "refs/heads/$MEERA")" == "$(cat "$SEED/meera-tip")" ]]

seed_finish
EOF
} | box_script

ok "taskbuddy planted: fetch $MEERA into $ADA (README conflict; code merges clean), push your branch"
