# Solution — Blame the Reminder Lead Time

Friends are getting due-soon pings almost immediately. Ananya handed you finding who last changed `REMINDER_MINUTES_BEFORE` — line history, not whole-file history. Investigation only; do not edit the repo.

## 1. Blame the file

```bash
cd ~/taskbuddy
git blame -e src/reminders.py
```

```text
^a1b2c3d (<meera@taskbuddy.local> ... 1) """Email reminder timing…"""
...
5e6f7a8b (<someone@taskbuddy.local> ... 5) REMINDER_MINUTES_BEFORE = 1  # minutes before a due time
```

Each line shows the commit that last changed **that line**.

## 2. Narrow it down

```bash
git blame -e -L '/^REMINDER_MINUTES_BEFORE/,+1' src/reminders.py
```

## 3. Confirm with the commit

```bash
git show <sha>
git log -L '/^REMINDER_MINUTES_BEFORE/,+1:src/reminders.py'
```

You will see the line go `15` → `10` → `1`; the last commit in that chain is your answer.

## 4. Write the answer

```bash
git log -1 --format=%ae <sha> > ~/answers/author-email
cat ~/answers/author-email
```

## Traps

- The author of the **first** commit created the file, not the bad value.
- Another person edited the **neighbouring** lines later — whole-file `git log` is misleading; line-level blame is precise.
