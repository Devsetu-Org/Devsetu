#!/usr/bin/env bash
# Ada's branch includes Meera's finished share work (code + both README notes),
# pushed; main untouched. Code files merge cleanly; README must keep both docs.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ADA=feature/share-list-ada
MEERA=feature/share-list-meera
main_seed="$(seed_value main-sha)"
meera_tip="$(seed_value meera-tip)"
ada_tip="$(seed_value ada-tip)"
ada_share="$(seed_value ada-share-hash)"
meera_audit="$(seed_value meera-audit-hash)"
[[ -n "$main_seed" && -n "$meera_tip" && -n "$ada_tip" && -n "$ada_share" && -n "$meera_audit" ]] \
  || { fail "lab seed missing; reset the lab"; exit 1; }
need_repo
need_remote

[[ "$(repo_branch)" == "$ADA" ]] \
  || fail "you should be on $ADA (got: '$(repo_branch)') — integrate Meera's branch into yours"
box_ok "test ! -d $REPO/.git/rebase-merge -a ! -d $REPO/.git/rebase-apply" \
  || fail "a rebase is still in progress — finish or abort it"
box_ok "test ! -f $REPO/.git/MERGE_HEAD" || fail "a merge is still in progress — finish it"

local_main="$(in_repo rev-parse main 2>/dev/null || true)"
[[ "$local_main" == "$main_seed" ]] \
  || fail "leave main alone (main is ${local_main:0:7}, expected ${main_seed:0:7})"
ok "local main untouched"

[[ "$(blob_hash HEAD src/share.py)" == "$ada_share" ]] \
  || fail "keep your src/share.py share path helper on $ADA"
[[ "$(blob_hash HEAD src/share_audit.py)" == "$meera_audit" ]] \
  || fail "bring Meera's src/share_audit.py onto $ADA (fetch $MEERA and merge or rebase it in)"
ok "both share code files on $ADA"

readme="$(in_repo show HEAD:README.md 2>/dev/null || true)"
echo "$readme" | grep -q '<<<<<<\|>>>>>>\|======' \
  && fail "conflict markers still in README.md — finish the resolve"
echo "$readme" | grep -qi 'eight' \
  || fail "keep Meera's note about eight-character redeem codes in README"
echo "$readme" | grep -qi 'pending' \
  || fail "keep your Share-pending redeem docs in README (resolve by keeping both sides)"
ok "README keeps both Meera's and your docs"

head="$(in_repo rev-parse HEAD 2>/dev/null || true)"
[[ "$head" != "$ada_tip" ]] \
  || fail "your tip never moved — fetch $MEERA, merge (or rebase) it into $ADA, resolve README, then push"
in_repo merge-base --is-ancestor "$meera_tip" HEAD 2>/dev/null \
  || fail "Meera's tip is not in your history — merge or rebase $MEERA into $ADA"
in_repo merge-base --is-ancestor "$ada_tip" HEAD 2>/dev/null \
  || fail "your original $ADA tip was lost — keep your commits when integrating Meera's branch"
ok "local tip includes Meera's finished branch and your work"

repo_clean || fail "working tree is not clean (git status)"
ok "working tree clean"

remote_main="$(in_remote rev-parse refs/heads/main 2>/dev/null || true)"
[[ "$remote_main" == "$main_seed" ]] || fail "remote main moved — push only $ADA"
ok "remote main untouched"

# Meera's branch must stay on the remote as she left it.
remote_meera="$(in_remote rev-parse "refs/heads/$MEERA" 2>/dev/null || true)"
[[ "$remote_meera" == "$meera_tip" ]] \
  || fail "leave $MEERA alone on origin — integrate into $ADA and push your branch"
ok "Meera's remote branch untouched"

remote_br="$(in_remote rev-parse "refs/heads/$ADA" 2>/dev/null || true)"
[[ -n "$remote_br" ]] || fail "push $ADA after integrating Meera's work"
[[ "$remote_br" == "$head" ]] \
  || fail "push $ADA: remote is ${remote_br:0:7}, local is ${head:0:7}"
ok "pushed synced $ADA"

remote_readme="$(in_box "git -c safe.directory=$REMOTE -C $REMOTE show refs/heads/$ADA:README.md" 2>/dev/null || true)"
echo "$remote_readme" | grep -qi 'eight' || fail "pushed tip lost Meera's eight-character redeem note"
echo "$remote_readme" | grep -qi 'pending' || fail "pushed tip lost your Share-pending docs"
ok "origin/$ADA has the combined README"

pass "$ADA includes Meera's share work and your docs; pushed; main untouched"
