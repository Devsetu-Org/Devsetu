# Solution — Untrack the Leaked Local Env

`.env.local` holds your personal email-reminder password. It was committed on
`fix/max-tasks` by mistake. Untrack it without deleting the file, ignore it
and `.cache/`, commit, push. Leave `main` alone.

```bash
cd ~/taskbuddy
git branch --show-current   # fix/max-tasks

printf '%s\n' '.env.local' '.cache/' >> .gitignore
git rm --cached .env.local
git add .gitignore
git commit -m "Stop tracking local env and cache files"
git push origin fix/max-tasks

# File still on disk, not in HEAD:
ls -la .env.local
git ls-files .env.local     # empty
```
