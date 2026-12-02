#!/usr/bin/env bash
# Capstone: detached HEAD with an orphaned commit, a half-finished conflicting merge, and leftover files.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

main_ttl="$((48 + RANDOM % 48))"     # main's share TTL (visible in conflict)
feat_ttl="$((12 + RANDOM % 24))"     # feature's share TTL (visible in conflict)
# Ananya / Ops sign-off value named in the Description tab (must differ from both sides).
final_ttl=168

ensure_git
fresh_home
set_learner_git_identity

{
  git_seed_prelude
  echo "main_ttl=$main_ttl; feat_ttl=$feat_ttl"
  cat <<'EOF'
base_repo 3000

cat >> config/app.conf <<'CONF'

[share]
share_link_ttl_hours = 24
CONF
git add config/app.conf
pcommit "Add share-list link settings"
seed fork-sha "$(git rev-parse HEAD)"

# feature/share-list forks here
git checkout -q -b feature/share-list
sed -i "s/^share_link_ttl_hours = .*/share_link_ttl_hours = $feat_ttl/" config/app.conf
cat >> config/app.conf <<'CONF'
redeem_code_length = 8
CONF
cat > src/share.py <<'PY'
"""Share-a-list links and redeem codes for TaskBuddy."""


def share_expires_in(ttl_hours: int) -> int:
    return max(ttl_hours, 1) * 3600


def redeem_code_ok(code: str, length: int = 8) -> bool:
    return len(code) == length and code.isalnum()
PY
git add -A
pcommit "Share-list: redeem codes and tunable TTL"
seed feature-sha "$(git rev-parse HEAD)"
seed share-hash "$(git rev-parse HEAD:src/share.py)"

# main moves on with its own TTL + workers
git checkout -q main
sed -i "s/^share_link_ttl_hours = .*/share_link_ttl_hours = $main_ttl/" config/app.conf
sed -i 's/^port = 8080/port = 8080\nworkers = 4/' config/app.conf
git add config/app.conf
pcommit "Hotfix: raise share TTL, run 4 workers"
seed main-sha "$(git rev-parse HEAD)"

# --- the mess ---
# 1) someone checked out main's commit directly (detached HEAD) and committed on top of it…
git checkout -q --detach
cat >> README.md <<'MD'

## Share a list

Friends mint share links; teammates redeem a short code to open the list.
MD
git add README.md
acommit "Document share-list in README"
seed orphan-sha "$(git rev-parse HEAD)"
seed readme-hash "$(git rev-parse HEAD:README.md)"

# 2) …then started merging feature/share-list, which conflicts in config/app.conf
cp config/app.conf config/app.conf.orig
printf '%s\n' "rejected hunk from the last merge attempt" > config/app.conf.rej
g merge feature/share-list >/dev/null 2>&1 || true
seed_finish
EOF
} | box_script

write_seed final-share-ttl "$final_ttl"

ok "taskbuddy planted in a mess (detached HEAD, share-list merge conflict, orphan commit; final=${final_ttl}h)"
