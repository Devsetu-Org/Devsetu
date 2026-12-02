# Solution — Land the Empty-List Hotfix on Release 1.0

Friends still use `release/1.0`. Meera's real empty-list fix is on `main`
(`HOTFIX:` …), but unfinished streaks work sits under it — merging would drag
that into 1.0. Cherry-pick **only** the hotfix onto the release. Git will stop
on `src/tasks.py`. Keep her safe fix, continue, then push `release/1.0`. Leave
`main` alone.

## 1. Find the hotfix

```bash
cd ~/taskbuddy
git log --oneline main
```

Copy the SHA whose subject starts with `HOTFIX:`.

## 2. Cherry-pick onto the release branch

```bash
git switch release/1.0
git cherry-pick <hotfix-sha>
```

Git stops on `src/tasks.py` — temporary helper vs Meera's fix.

## 3. Resolve the conflict

Keep **Meera's** empty-list fix (`if task_count <= 0: return 1`, then
`min(task_count, …)`). Drop the temporary `return task_count` helper. Delete
every conflict marker.

```bash
nano src/tasks.py
grep -nE '^(<<<<<<<|=======|>>>>>>>)' src/tasks.py   # should print nothing
git add src/tasks.py
git cherry-pick --continue
ls src/   # no streaks.py
```

Exactly one new commit on the release tip. A new SHA is normal for a cherry-pick.

## 4. Push the release tip

```bash
git push origin release/1.0
```

Do **not** push or rewrite `main`.

## 5. Optional

```bash
mkdir -p ~/answers
echo <hotfix-sha> > ~/answers/hotfix-sha
```

## Notes

- Merging `main` into `release/1.0` fails the lab — unfinished streaks land with it.
- Keeping the temporary helper fails — empty lists still crash.
- Leave `main` exactly as you found it.
