# Solution — Parallel Sync Hotfix with a Worktree

You are mid-edit teaching TaskBuddy to retry when the phone is slow. Leave that
unfinished. Separately, phone sync must stop waiting after 30 seconds. Use a
**second worktree** so both checkouts exist at once — timeout fix in one folder,
WIP untouched in the other.

## 1. See the dirty tree

```bash
cd ~/taskbuddy
git status
git branch --show-current   # feature/sync-phone
```

## 2. Add a worktree from main

```bash
git worktree add -b fix/sync-timeout-30 ~/taskbuddy-sync-fix main
```

That creates a second checkout at `~/taskbuddy-sync-fix` on a new branch based
on `main`. Your original tree stays dirty.

## 3. Ship the hotfix in the worktree

```bash
cd ~/taskbuddy-sync-fix
nano config/app.conf   # sync_timeout_seconds = 30
git add config/app.conf
git commit -m "Set sync timeout to 30 seconds"
git push -u origin fix/sync-timeout-30
```

## 4. Remove the worktree and return

```bash
cd ~/taskbuddy
git worktree remove ~/taskbuddy-sync-fix
git branch --show-current   # feature/sync-phone
git status
```
