# Solution — Restore the Deleted Reminder Format Helper

`format_reminder` was removed in a cleanup that also changed other files. Inspect that commit; restore **only** `src/reminder_format.py` onto `fix/restore-reminder-format` and push — leave `main` alone.

```bash
cd ~/taskbuddy
git log -S'format_reminder' --oneline
git show <delete-sha>    # notice other paths changed too
git switch -c fix/restore-reminder-format
git restore --source=<delete-sha>^ -- src/reminder_format.py
git add src/reminder_format.py
git commit -m "Restore format_reminder for due-task emails"
git push -u origin fix/restore-reminder-format
```

Reverting the whole cleanup would bring the helper back and undo the other edits Ananya wants to keep — that fails the grader.
