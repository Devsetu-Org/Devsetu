# Solution — Recover Lost Repeat-Tasks Work

You accidentally reset away the daily-chores commit on `feature/repeat-tasks`
before it was on the remote. Find it in the reflog, put the feature tip back,
then push for review. Leave `main` alone.

## 1. Confirm it is gone

```bash
cd ~/taskbuddy
git branch --show-current   # feature/repeat-tasks
git log --oneline           # no "Add repeat tasks daily helper"
ls src                      # no repeat_tasks.py
```

## 2. Ask the reflog

```bash
git reflog
```

```text
79fdd2d HEAD@{0}: reset: moving to HEAD~1
1102836 HEAD@{1}: commit: Add repeat tasks daily helper
...
```

`HEAD@{1}` is the lost commit.

## 3. Restore it on the feature

```bash
git reset --hard <lost-sha>
# or: git cherry-pick <lost-sha>
```

Stay on `feature/repeat-tasks`.

## 4. Push for review

```bash
git push -u origin feature/repeat-tasks
git log --oneline
cat src/repeat_tasks.py
git status
```

Do not push `main`. Ananya reviews the feature branch.

## Takeaways

- A hard reset can hide a local commit from the branch tip. Recover it locally
  first; the remote only learns after you push.
- The reflog is a local safety net — it is not shared with the remote.
