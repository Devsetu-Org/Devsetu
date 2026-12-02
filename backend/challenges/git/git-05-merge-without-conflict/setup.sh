#!/usr/bin/env bash
# Sync workflow: Rohan's feature/due-dates and an advanced main live only on
# the squad remote. Local main is intentionally stale; no local feature branch.
# Learner must fetch, check out the remote feature, merge advanced main into it,
# resolve, and push the feature — leave remote main alone.
# Auto-merges non-overlapping edits; conflicts only on reminder_channel in config/app.conf.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

# Production reminder value (keep). Feature branch uses slack (drop).
main_channel=email
feat_channel=slack
BR=feature/due-dates

ensure_git
fresh_home
set_learner_git_identity
ensure_forge_git_host

{
  git_seed_prelude
  echo "main_channel=$main_channel; feat_channel=$feat_channel"
  echo "BR=$(printf '%q' "$BR")"
  cat <<'EOF'
base_repo

# Shared ancestor: draft reminder channel (both sides will change this line)
cat >> config/app.conf <<'CONF'

[due_dates]
reminder_channel = none
CONF
git add config/app.conf
pcommit "Draft due-date reminder channel setting"
seed outdated-main-sha "$(git rev-parse HEAD)"

# feature/due-dates: Rohan's helper + enable due dates, route reminders to Slack
git checkout -q -b "$BR"
cat > src/due_dates.py <<'PY'
"""Due-date helpers for TaskBuddy tasks."""


def format_due(date_str: str) -> str:
    return date_str.strip()
PY
git add src/due_dates.py
rcommit "Add due-date formatting helper"
awk '
  /^\[due_dates\]$/ && !done {
    print
    print "enabled = true"
    done = 1
    next
  }
  { print }
' config/app.conf > config/app.conf.tmp && mv config/app.conf.tmp config/app.conf
sed -i "s/^reminder_channel = .*/reminder_channel = $feat_channel/" config/app.conf
git add config/app.conf
rcommit "Enable due dates and send reminders over Slack"
seed feature-sha "$(git rev-parse HEAD)"
seed due-dates-hash "$(git rev-parse HEAD:src/due_dates.py)"

# main moved: task_title (clean vs feature) + production reminder channel + workers
git checkout -q main
cat >> src/tasks.py <<'PY'


def task_title(name: str) -> str:
    return name.strip().title()
PY
git add src/tasks.py
gcommit "Ananya Rao" "ananya@taskbuddy.local" \
  "Add task_title helper for list display"
sed -i "s/^reminder_channel = .*/reminder_channel = $main_channel/" config/app.conf
sed -i 's/^max_tasks = 100/max_tasks = 100\nworkers = 4/' config/app.conf
git add config/app.conf
gcommit "Ananya Rao" "ananya@taskbuddy.local" \
  "Hotfix: send due-date reminders by email after Slack trouble, run 4 workers"
seed main-sha "$(git rev-parse HEAD)"
seed tasks-hash "$(git rev-parse HEAD:src/tasks.py)"

# Squad remote gets advanced main + Rohan's feature; then rewind the learner clone.
attach_remote
git push "$REMOTE" "main:refs/heads/main"
git push "$REMOTE" "$BR:refs/heads/$BR"
chown -R learner:learner "$REMOTE"

outdated="$(cat "$SEED/outdated-main-sha")"
advanced="$(cat "$SEED/main-sha")"
feature_tip="$(cat "$SEED/feature-sha")"

git checkout -q main
git reset --hard "$outdated"
git branch -D "$BR"
# Stale/missing remote-tracking refs — learner must fetch to see tips.
git update-ref "refs/remotes/origin/main" "$outdated"
git update-ref -d "refs/remotes/origin/$BR" 2>/dev/null || true
git config --unset "branch.$BR.remote" 2>/dev/null || true
git config --unset "branch.$BR.merge" 2>/dev/null || true

# Learner starts on outdated local main; no local feature until fetch.
[[ "$(git rev-parse --abbrev-ref HEAD)" == "main" ]]
[[ "$(git rev-parse main)" == "$outdated" ]]
! git show-ref --verify --quiet "refs/heads/$BR"
! git show-ref --verify --quiet "refs/remotes/origin/$BR"
[[ "$(git rev-parse refs/remotes/origin/main)" == "$outdated" ]]
[[ -d "$REPO/.git" ]] || { echo "setup bug: $REPO missing" >&2; exit 1; }
git remote get-url origin >/dev/null
# Bare remote has the advanced tips.
[[ "$(git -C "$REMOTE" rev-parse refs/heads/main)" == "$advanced" ]]
[[ "$(git -C "$REMOTE" rev-parse "refs/heads/$BR")" == "$feature_tip" ]]

seed_finish
EOF
} | box_script

write_seed main-reminder-channel "$main_channel"

box_ok "test -d /home/learner/taskbuddy/.git" \
  || { fail "setup did not plant ~/taskbuddy"; exit 1; }
box_ok "test -d /srv/git/taskbuddy.git" \
  || { fail "setup did not plant the team remote"; exit 1; }

ok "taskbuddy planted: fetch Rohan's $BR, merge advanced main into it, push the feature (main reminder_channel=${main_channel}, feature reminder_channel=${feat_channel})"
