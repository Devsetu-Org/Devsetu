#!/usr/bin/env bash
# The REMINDER_MINUTES_BEFORE line is wrong. Learner uses blame/log to find who LAST changed it.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

culprit_idx="$((RANDOM % 4))"

ensure_git
fresh_home
ensure_answers
set_learner_git_identity

{
  git_seed_prelude
  echo "culprit_idx=$culprit_idx"
  cat <<'EOF'
devs=(
  "Rohan Desai|rohan@taskbuddy.local"
  "Meera Kapoor|meera@taskbuddy.local"
  "Ananya|ananya@taskbuddy.local"
  "Ada Learner|ada@taskbuddy.local"
)
culprit="${devs[$culprit_idx]}"
others=()
for i in 0 1 2 3; do
  if [ "$i" -ne "$culprit_idx" ]; then others+=("${devs[$i]}"); fi
done
# commit helper: author "Name|email"
dc() { gcommit "${1%%|*}" "${1##*|}" "$2"; }

base_repo 3000

cat > src/reminders.py <<'PY'
"""Email reminder timing for TaskBuddy due times."""

DEFAULT_SNOOZE_MINUTES = 40
MAX_PENDING = 500
REMINDER_MINUTES_BEFORE = 15  # minutes before a due time


def reminder_lead_minutes() -> int:
    return REMINDER_MINUTES_BEFORE
PY
git add src/reminders.py
pcommit "Add reminder timing module"

# someone else nudges the lead time first (not the last change)
sed -i 's/^REMINDER_MINUTES_BEFORE = 15 /REMINDER_MINUTES_BEFORE = 10 /' src/reminders.py
git add src/reminders.py
dc "${others[0]}" "Apply a small reminder lead-time bump"

# unrelated tweak to a different line in the same file
sed -i 's/^MAX_PENDING = 500/MAX_PENDING = 400/' src/reminders.py
git add src/reminders.py
dc "${others[1]}" "Lower the pending-reminder cap to 400"

# THE change: last person to touch the REMINDER_MINUTES_BEFORE line
sed -i 's/^REMINDER_MINUTES_BEFORE = 10 /REMINDER_MINUTES_BEFORE = 1 /' src/reminders.py
git add src/reminders.py
dc "$culprit" "Tune reminder lead time for noisy due alerts"
seed author-email "${culprit##*|}"
seed author-name "${culprit%%|*}"

# later commits by others on neighbouring lines / other files
sed -i 's/^DEFAULT_SNOOZE_MINUTES = 40/DEFAULT_SNOOZE_MINUTES = 45/' src/reminders.py
git add src/reminders.py
dc "${others[2]}" "Raise default snooze to 45 minutes"
cat >> README.md <<'MD'

## Reminders

Reminder timing lives in `src/reminders.py`.
MD
git add README.md
dc "${others[0]}" "Point README at the reminders module"

seed main-sha "$(git rev-parse HEAD)"
seed_finish
EOF
} | box_script

ok "taskbuddy planted for a blame investigation"
