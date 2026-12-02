# Solution — Revert the Silenced Reminders

`origin/main` is the squad's official shared version of TaskBuddy. A local-testing change that turned reminders off already landed there under Meera's due-date SLA helper (`src/due_date_sla.py`). Ananya forbids direct pushes to `main` — open a fix branch, revert only the bad commit, push for review.

## 1. Branch from main

```bash
cd ~/taskbuddy
git switch -c fix/reenable-reminders
git log --oneline
git show <sha>           # "Silence reminders during local testing"
```

The bad commit is below `Add due-date SLA breach check helper`, so `git revert HEAD` would undo Meera's feature instead.

## 2. Revert on the fix branch

```bash
git revert --no-edit <bad-sha>
```

Git creates `Revert "Silence reminders during local testing"` with the inverse patch. Meera's `src/due_date_sla.py` commit above is unaffected because it touched a different file.

## 3. Push for review (not main)

```bash
git push -u origin fix/reenable-reminders
cat src/reminders.py           # REMINDERS_ENABLED = True again
cat src/due_date_sla.py        # SLA helper still intact
git status
git log --oneline --graph --all --decorate
```

Leave `main` where you found it. Ananya reviews the branch and brings it into `main` next; this lab ends at the push.

## revert vs reset

- `git revert` adds a new commit that undoes an old one. Safe when the bad tip was already shared — and keeps later feature commits intact.
- `git reset --hard` moves the branch pointer back and discards commits. Only for local, unshared work (see the next lab).
