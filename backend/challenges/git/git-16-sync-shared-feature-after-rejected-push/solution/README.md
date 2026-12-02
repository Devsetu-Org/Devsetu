# Solution — Bring Meera's Share Branch Into Yours

Same share-list story. Meera finished `feature/share-list-meera` and pushed
first. Integrate that tip into `feature/share-list-ada`, keep both code helpers
and both README notes, push **your** branch. Leave `main` alone.

## 1. Fetch her branch

```bash
cd ~/taskbuddy
git fetch origin
git branch -a
git log --oneline --graph --all --decorate
```

## 2. Bring her work into yours

```bash
git switch feature/share-list-ada
git merge origin/feature/share-list-meera
```

`src/share.py` and `src/share_audit.py` should merge cleanly. `README.md` may
conflict.

## 3. Resolve README — keep both docs

Combine Meera's eight-character redeem note **and** your Share-pending docs.
Remove every conflict marker.

```bash
nano README.md
git add README.md
git commit   # finish the merge (or git rebase --continue if you rebased)
```

## 4. Push your branch

```bash
git push -u origin feature/share-list-ada
```

Do not push `main`, and do not rewrite her remote branch.
