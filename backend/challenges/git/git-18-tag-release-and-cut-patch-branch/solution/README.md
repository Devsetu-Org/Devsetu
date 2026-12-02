# Solution — Tag 2.0.0 and Cut a 1.0 Patch Branch

Two independent jobs. Order does not matter.

## 1. Annotate and push today's 2.0.0 tip

```bash
cd ~/taskbuddy
git tag -a v2.0.0 -m "taskbuddy 2.0.0"
git show v2.0.0
git push origin v2.0.0
```

Use `-a` (annotated). Plain `git push` does **not** send tags.

## 2. Cut hotfix/1.0.1 from v1.0.0 and land the patch

```bash
git switch -c hotfix/1.0.1 v1.0.0
```

On that branch (still 1.0 — no 2.0 files):

- `config/app.conf`: set `check_interval_seconds = 60`
- `VERSION`: set to `1.0.1`

```bash
git add config/app.conf VERSION
git commit -m "Fix health check interval for 1.0.1"
git push -u origin hotfix/1.0.1
```

## 3. Leave main alone

```bash
git switch main
git status
```

Do not push new commits to `main`. The hotfix must stay based on `v1.0.0`, not on today's tip.
