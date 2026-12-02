# Solution — Branch the Max-Tasks Fix into Atomic Commits

`main` still has `max_tasks = 0`. Your three edits are dirty. Put them on
`fix/max-tasks` as three commits (one file each), push that branch, leave
`main` alone.

## 1. Open the fix branch

```bash
cd ~/taskbuddy
git status
git switch -c fix/max-tasks
```

Your dirty edits travel with you.

## 2. Three atomic commits

```bash
git add config/app.conf
git commit -m "Restore max tasks to 100 so friends can add items"

git add README.md
git commit -m "Document how to run TaskBuddy locally"

git add src/main.py
git commit -m "Add version constant and print it in the banner"

git log --oneline main..HEAD
```

Exactly three commits, one file each, clear subjects.

## 3. Push the branch — not main

```bash
git push -u origin fix/max-tasks
git status
```

Leave `main` exactly where you found it.
