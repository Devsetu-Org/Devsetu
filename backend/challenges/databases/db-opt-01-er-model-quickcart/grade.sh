#!/usr/bin/env bash
# Optional ER modelling — Maple Library (four entities, three 1:N links).
# Form-only submits set ANSWERS_DIR and grade on the backend, with no machine.
# A started box still reads ~/answers inside the pod.
if [[ -n "${ANSWERS_DIR:-}" ]]; then
  set -euo pipefail
  _grade_failures=0
  _grade_miss=0
  fail() {
    echo "FAIL: $*" >&2
    echo "fail: $*"
    _grade_failures=$((_grade_failures + 1))
    _grade_miss=1
  }
  pass() {
    if [[ "${_grade_failures}" -gt 0 ]]; then
      exit 1
    fi
    echo "PASS: $*"
    exit 0
  }
  ok() {
    if [[ "${_grade_miss}" -eq 0 ]]; then
      echo "ok: $*"
    fi
    _grade_miss=0
  }
  bail_if_failed() {
    if [[ "${_grade_failures}" -gt 0 ]]; then
      exit 1
    fi
  }
  answer() {
    local key=$1
    if [[ -f "$ANSWERS_DIR/$key" ]]; then
      sed -e 's/[[:space:]]*$//' "$ANSWERS_DIR/$key"
    fi
  }
else
  source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
  use_maple_db

  answers=/home/learner/answers

  answer() {
    local key=$1
    in_box "test -f $answers/$key && cat $answers/$key" 2>/dev/null | sed -e 's/[[:space:]]*$//' || true
  }
fi

trim() {
  sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//' <<<"$1"
}

# Case-insensitive normalize (entities list + MC ids).
norm() {
  trim "$1" | tr '[:upper:]' '[:lower:]'
}

got_entities="$(norm "$(answer entitiesList)")"
got_author="$(norm "$(answer authorModel)")"
got_loan="$(norm "$(answer loanModel)")"
got_email="$(norm "$(answer emailModel)")"
got_rel_ab="$(norm "$(answer relAuthorBooks)")"
got_rel_ml="$(norm "$(answer relMemberLoans)")"
got_rel_bl="$(norm "$(answer relBookLoans)")"

[[ -n "$got_entities" && -n "$got_author" && -n "$got_loan" && -n "$got_email" \
  && -n "$got_rel_ab" && -n "$got_rel_ml" && -n "$got_rel_bl" ]] \
  || fail "Fill every Investigation field, then Submit"

entity_count=0
while IFS= read -r part; do
  part="$(trim "$part")"
  [[ -z "$part" ]] && continue
  # Strip incidental punctuation around a comma-separated name.
  part="$(printf '%s' "$part" | tr -d '[:space:]' | sed -e 's/^[^a-z0-9_]*//' -e 's/[^a-z0-9_]*$//')"
  [[ -z "$part" ]] && continue
  entity_count=$((entity_count + 1))
  if [[ "$part" =~ ^e-?mails?$ ]]; then
    fail "Email is a column on members, not its own entity"
  fi
done < <(printf '%s\n' "$got_entities" | tr ',' '\n')

[[ "$entity_count" -le 5 ]] \
  || fail "List at most 5 entities (comma-separated, case-insensitive). Maple Library needs members, authors, books, and loans (got $entity_count names)"

# Substring match on the already lowercased, comma-joined list.
need_ent() {
  local needle=$1 label=$2
  if [[ "$got_entities" != *"$needle"* ]]; then
    fail "Entities should mention $label (comma-separated, case-insensitive; got: $got_entities)"
    return 1
  fi
  return 0
}

need_ent member "members" || true
need_ent author "authors" || true
need_ent book "books" || true
need_ent loan "loans" || true
bail_if_failed
ok "four entities listed"

[[ "$got_author" == "authors_fk" ]] \
  || fail "Author: keep a separate authors table; each book points at one author"
ok "author modelling"

[[ "$got_loan" == "loans_table" ]] \
  || fail "Loan: use a loans table (member, book, due date) — not a overwrite column on books"
ok "loan modelling"

[[ "$got_email" == "column_on_member" ]] \
  || fail "Email: store it as a column on members"
ok "email stays a column"

[[ "$got_rel_ab" == "author_one_books_many" ]] \
  || fail "Authors ↔ books: one author → many books (FK on books)"
ok "authors 1—N books"

[[ "$got_rel_ml" == "member_one_loans_many" ]] \
  || fail "Members ↔ loans: one member → many loans (FK on loans)"
ok "members 1—N loans"

[[ "$got_rel_bl" == "book_one_loans_many" ]] \
  || fail "Books ↔ loans: one book → many loans (FK on loans)"
ok "books 1—N loans"

pass "Maple Library ER investigation"
