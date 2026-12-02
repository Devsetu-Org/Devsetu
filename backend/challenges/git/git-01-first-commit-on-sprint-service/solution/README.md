# Solution — Clone, Commit, and Push

The squad's git host is **git.taskbuddy.local**. Clone over SSH, change config,
commit, and push. The brief (which switches to turn on) is in the
**Description** tab.

## 1. Clone into your home directory

Nothing is pre-placed under `~/taskbuddy`. Clone from home so Git creates
the folder for you:

```bash
cd ~
git clone learner@git.taskbuddy.local:/srv/git/taskbuddy.git
cd taskbuddy
git remote -v
git log --oneline
```

One commit from Meera. `origin` points at `learner@git.taskbuddy.local:...`.

## 2. Configure your identity

Git refuses to commit without a name and email:

```bash
git config --global user.name "Ada Learner"
git config --global user.email "ada@taskbuddy.local"
git config --global --list | grep user
```

## 3. Edit the config

Flip only **edit_tasks** and **delete_tasks** to `on`. Leave `max_tasks` and
`reminders` alone.

```bash
nano config/app.conf
git diff
```

`git diff` should show exactly two changed lines under `[features]`.

## 4. Stage, commit, and push

```bash
git add config/app.conf
git commit -m "Turn on edit and delete for tasks"
git push origin main
git status
git log --oneline
```

Then **Submit**. The grader checks identity, your local commit, that only those
two feature switches changed, and that **remote `main` matches your HEAD**.
