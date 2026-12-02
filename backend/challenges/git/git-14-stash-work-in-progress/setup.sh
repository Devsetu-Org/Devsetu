#!/usr/bin/env bash
# Dirty share-list WIP on a feature. Ananya needs TTL=72 on a fix branch from main.
# Stash → fix branch → commit → push → pop. Leave main alone.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

F=feature/share-list
FIX=fix/share-ttl-72
ttl_hours=72

ensure_git
fresh_home
set_learner_git_identity
ensure_forge_git_host

{
  git_seed_prelude
  echo "F=$(printf '%q' "$F")"
  echo "FIX=$(printf '%q' "$FIX")"
  cat <<'EOF'
base_repo 0

cat >> config/app.conf <<'CONF'

[share]
share_link_ttl_hours = 0
redeem_code_length = 8
CONF
git add config/app.conf
pcommit "Add share-list link TTL"
seed main-sha "$(git rev-parse HEAD)"
seed main-entry-hash "$(git rev-parse HEAD:src/main.py)"

git checkout -q -b "$F"
cat > src/main.py <<'PY'
"""taskbuddy entrypoint (stub for git labs)."""


def share_banner() -> str:
    return "taskbuddy ready"


def main() -> None:
    print(share_banner())


if __name__ == "__main__":
    main()
PY
git add src/main.py
pcommit "Extract share_banner() in main"
seed feature-sha "$(git rev-parse HEAD)"

cat > src/main.py <<'PY'
"""taskbuddy entrypoint (stub for git labs)."""

SHARE_PREVIEW = True  # WIP: show pending share-link count in the banner


def share_banner() -> str:
    msg = "taskbuddy ready"
    if SHARE_PREVIEW:
        msg += " | pending shares: TODO"
    return msg


def main() -> None:
    print(share_banner())


if __name__ == "__main__":
    main()
PY
seed wip-hash "$(git hash-object src/main.py)"

attach_remote
git push "$REMOTE" "main:refs/heads/main"
git push "$REMOTE" "$F:refs/heads/$F"

seed_finish
EOF
} | box_script

write_seed share-ttl-hours "$ttl_hours"
write_seed fix-branch "$FIX"
write_seed feature-branch "$F"

ok "taskbuddy planted mid-share-list feature with dirty WIP; stash → $FIX → push (ttl=${ttl_hours}h)"
