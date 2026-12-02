#!/usr/bin/env bash
# feature/export-csv has 5 noisy WIP commits on origin only. Learner starts on
# main, fetches/checks out the feature, squashes into 2 meaningful commits, then
# force-with-lease pushes so Ananya can review.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

BR=feature/export-csv

ensure_git
fresh_home
set_learner_git_identity
ensure_forge_git_host

{
  git_seed_prelude
  echo "BR=$(printf '%q' "$BR")"
  cat <<'EOF'
base_repo
seed main-sha "$(git rev-parse HEAD)"

git checkout -q -b "$BR"
mkdir -p tests

cat > src/export_csv.py <<'PY'
"""CSV export for TaskBuddy task lists (skeleton)."""


def export_rows(tasks):
    pass
PY
git add -A
acommit "wip"

cat > src/export_csv.py <<'PY'
"""CSV export for TaskBuddy task lists."""

HEADERS = ("id", "title", "status", "due")


def export_rows(tasks: list) -> list:
    rows = [HEADERS]
    for task in tasks:
        rows.append(
            (
                str(task.get("id", "")),
                str(task.get("title", "")),
                str(task.get("status", "")),
                str(task.get("due", "")),
            )
        )
    return rows
PY
git add -A
acommit "wip 2 - actually write it"

cat > tests/test_export_csv.py <<'PY'
from src.export_csv import export_rows, HEADERS


def test_headers_first():
    rows = export_rows([])
    assert rows[0] == HEADERS


def test_one_task():
    rows = export_rows([{"id": "t1", "title": "Ship", "status": "done", "due": "2026-04-01"}])
    assert rows[1] == ("t1", "Ship", "done", "2026-04-01")
PY
git add -A
acommit "WIP tests"

sed -i 's/str(task.get("due", ""))/str(task.get("due") or "")/' src/export_csv.py
git add -A
acommit "fixup typo in export_csv"

cat >> README.md <<'MD'

## CSV export

`src/export_csv.py` turns task lists into CSV rows for downloads.
MD
git add -A
acommit "wip docs"

seed orig-tip "$(git rev-parse HEAD)"
seed orig-tree "$(git rev-parse 'HEAD^{tree}')"

# Squad remote: main + the noisy pre-squash feature tip. Learner starts on main
# with no local feature — must fetch and check out origin/$BR before squashing.
attach_remote
git push "$REMOTE" "main:refs/heads/main"
git push "$REMOTE" "$BR:refs/heads/$BR"
chown -R learner:learner "$REMOTE"

main_tip="$(cat "$SEED/main-sha")"
feature_tip="$(cat "$SEED/orig-tip")"

git checkout -q main
git branch -D "$BR"
git update-ref "refs/remotes/origin/main" "$main_tip"
git update-ref -d "refs/remotes/origin/$BR" 2>/dev/null || true
git config --unset "branch.$BR.remote" 2>/dev/null || true
git config --unset "branch.$BR.merge" 2>/dev/null || true

[[ "$(git rev-parse --abbrev-ref HEAD)" == "main" ]]
[[ "$(git rev-parse main)" == "$main_tip" ]]
! git show-ref --verify --quiet "refs/heads/$BR"
! git show-ref --verify --quiet "refs/remotes/origin/$BR"
[[ "$(git -C "$REMOTE" rev-parse refs/heads/main)" == "$main_tip" ]]
[[ "$(git -C "$REMOTE" rev-parse "refs/heads/$BR")" == "$feature_tip" ]]
git remote get-url origin >/dev/null

seed_finish
EOF
} | box_script

box_ok "test -d /home/learner/taskbuddy/.git" \
  || { fail "setup did not plant ~/taskbuddy"; exit 1; }
box_ok "test -d /srv/git/taskbuddy.git" \
  || { fail "setup did not plant the team remote"; exit 1; }

ok "taskbuddy planted: fetch $BR from origin, squash WIP into 2 commits, force-with-lease push"
