# Solution — Stash Share-List WIP for the TTL Hotfix

Your unfinished "Share pending…" message edit blocks switching off
`feature/share-list`. Stash it, land `fix/share-ttl-72` from `main`, push for
Ananya, then restore the WIP.

## 1. Stash the WIP

```bash
cd ~/taskbuddy
git status
git stash push -m "share message wip"
git status
```

## 2. Fix branch from main

```bash
git switch main
git switch -c fix/share-ttl-72
nano config/app.conf   # share_link_ttl_hours = 72
git add config/app.conf
git commit -m "Set share link TTL to 72 hours"
git push -u origin fix/share-ttl-72
```

## 3. Restore the feature WIP

```bash
git switch feature/share-list
git stash pop
git stash list          # empty
git status              # M src/main.py
```

Leave `main` where you found it.
