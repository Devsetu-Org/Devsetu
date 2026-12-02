#!/usr/bin/env bash
# Bad reminders-off commit sits under Meera's due-date SLA helper commit on shared main.
# Learner opens a fix branch, reverts on that branch, pushes for review — leaves main alone.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_git
fresh_home
set_learner_git_identity
ensure_forge_git_host

{
  git_seed_prelude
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
seed good-notify-hash "$(git rev-parse HEAD:src/reminders.py)"

# the bad commit
cat > src/reminders.py <<'PY'
"""Email reminders for TaskBuddy task due times."""

REMINDERS_ENABLED = False  # silence while testing locally
CHANNEL = "email"


def should_remind(event: str) -> bool:
    return REMINDERS_ENABLED and event in ("due_soon", "overdue")
PY
git add src/reminders.py
gcommit "Dev Intern" "intern@taskbuddy.local" "Silence reminders during local testing"
seed bad-sha "$(git rev-parse HEAD)"

# good helper feature that landed afterwards — must survive
cat > src/due_date_sla.py <<'PY'
"""Due-date breach checks for active TaskBuddy tasks."""

DEFAULT_SLA_HOURS = 48


def is_sla_breached(age_hours: int, limit_hours: int = DEFAULT_SLA_HOURS) -> bool:
    return age_hours > limit_hours


def sla_badge(age_hours: int, limit_hours: int = DEFAULT_SLA_HOURS) -> str:
    return "breached" if is_sla_breached(age_hours, limit_hours) else "ok"
PY
git add src/due_date_sla.py
pcommit "Add due-date SLA breach check helper"
seed main-sha "$(git rev-parse HEAD)"
seed sla-hash "$(git rev-parse HEAD:src/due_date_sla.py)"

attach_remote
seed_finish
EOF
} | box_script

ok "taskbuddy planted: bad reminders-off under due-date SLA helper on main; open a fix branch, revert, push for review"
