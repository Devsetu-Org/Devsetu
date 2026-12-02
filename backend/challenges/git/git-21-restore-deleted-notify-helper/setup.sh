#!/usr/bin/env bash
# format_reminder was deleted in a mixed cleanup commit (other wanted
# edits in the same commit). Blame cannot see deleted lines. Learner finds the
# change in history, restores ONLY the helper onto a fix branch, pushes for
# review — leave main alone. A full revert of the cleanup would undo the
# wanted edits and must fail the grader.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

BR=fix/restore-reminder-format

ensure_git
fresh_home
set_learner_git_identity
ensure_forge_git_host

{
  git_seed_prelude
  echo "BR=$(printf '%q' "$BR")"
  cat <<'EOF'
base_repo 3000

cat > src/reminders.py <<'PY'
"""Email reminders for TaskBuddy task due times."""

REMINDERS_ENABLED = True
CHANNEL = "email"


def should_remind(event: str) -> bool:
    return REMINDERS_ENABLED and event in ("due_soon", "overdue")
PY
git add src/reminders.py
pcommit "Add reminders helper for due tasks"

cat > src/reminder_format.py <<'PY'
"""Payload formatting for TaskBuddy reminder emails."""


def format_reminder(event: str, task_id: str) -> dict:
    """Build the email-shaped body friends expect for due events."""
    return {
        "event": event,
        "task_id": task_id,
        "channel": "email",
        "source": "taskbuddy",
    }
PY
git add src/reminder_format.py
pcommit "Add format_reminder for due-task emails"
seed good-format-hash "$(git rev-parse HEAD:src/reminder_format.py)"
seed helper-sha "$(git rev-parse HEAD)"

cat >> README.md <<'MD'

## Reminders

`should_remind()` decides whether due events ping friends.
`format_reminder()` builds the email body.
MD
git add README.md
pcommit "Document reminders briefly"

# Mixed cleanup: delete the helper AND keep-wanted edits in the same commit.
# Reverting this whole commit would restore the helper but also undo the
# should_remind trim and the README cleanup — grader requires those to stay.
cat > src/reminders.py <<'PY'
"""Email reminders for TaskBuddy task due times."""

REMINDERS_ENABLED = True
CHANNEL = "email"


def should_remind(event: str) -> bool:
    # Cleanup: only due_soon — overdue uses a separate path now.
    return REMINDERS_ENABLED and event == "due_soon"
PY
cat >> README.md <<'MD'

Payload formatting for reminder emails lives with the sender after cleanup.
MD
git rm -q src/reminder_format.py
git add src/reminders.py README.md
gcommit "Dev Intern" "intern@taskbuddy.local" \
  "Reminders cleanup: drop unused format helper and trim should_remind"
seed delete-sha "$(git rev-parse HEAD)"

cat > src/due_date_sla.py <<'PY'
"""Due-date breach checks for active TaskBuddy tasks."""

DEFAULT_SLA_HOURS = 48


def is_sla_breached(age_hours: int, limit_hours: int = DEFAULT_SLA_HOURS) -> bool:
    return age_hours > limit_hours
PY
git add src/due_date_sla.py
pcommit "Add due-date SLA breach check helper"

seed main-sha "$(git rev-parse HEAD)"
# Wanted cleanup must remain on the fix tip even after restoring the helper.
seed keep-board-notify-hash "$(git rev-parse HEAD:src/reminders.py)"
seed keep-readme-hash "$(git rev-parse HEAD:README.md)"

attach_remote
git push "$REMOTE" "main:refs/heads/main"

# Learner starts on main; opens a fix branch to restore
git switch main

seed_finish
EOF
} | box_script

ok "mixed cleanup deleted reminder format helper; restore only that file onto $BR and push"
