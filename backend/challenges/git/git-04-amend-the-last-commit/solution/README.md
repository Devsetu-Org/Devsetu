# Solution — Amend the Tip on fix/max-tasks

## 1. Inspect

```bash
cd ~/taskbuddy
git branch --show-current     # fix/max-tasks
git status                    # docs/max-tasks.md untracked
git log --oneline main..HEAD  # three commits, already on origin
git show --stat HEAD
```

## 2. Fold the writeup into the tip

```bash
git add docs/max-tasks.md
git commit --amend --no-edit
git log --oneline main..HEAD  # still three commits, new tip SHA
```

## 3. Publish the rewritten tip

Plain `git push` is rejected — the old tip is already on origin. Update **your**
fix branch:

```bash
git push --force-with-lease origin fix/max-tasks
git status
git log --oneline --all --graph
```

Leave `main` alone.

## Rule of thumb

Amend rewrites the tip. After that tip was already pushed on an unmerged fix
branch, update origin with `--force-with-lease`. Never plain `--force`, and
never rewrite `main`.
