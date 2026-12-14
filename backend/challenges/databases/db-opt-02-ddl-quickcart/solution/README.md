# Solution — Build Maple Library's Schema in Postgres

This lab is **practice** (no Submit). The schema below matches the Investigation answers from the previous optional lab.

## From the Investigation

| Choice | Decision |
| --- | --- |
| Entities | `members`, `authors`, `books`, `loans` |
| Author | Separate `authors` table; each book points at one author |
| Loan | Separate `loans` table with member, book, and due date |
| Email | Column on `members` |
| Links | authors 1—N books · members 1—N loans · books 1—N loans |

## Schema

See also `schema.sql` in this solution folder.

```sql
CREATE TABLE members (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL
);

CREATE TABLE authors (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE books (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  author_id TEXT NOT NULL REFERENCES authors(id)
);

CREATE TABLE loans (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES members(id),
  book_id TEXT NOT NULL REFERENCES books(id),
  due_on TEXT NOT NULL
);
```

## Why these keys

- Each table has a `TEXT` primary key so rows can be named and referenced.
- `books.author_id` → `authors` (one author, many books).
- `loans.member_id` → `members` and `loans.book_id` → `books` (one member or book, many loans over time).
- `email` stays on `members`; `due_on` stays on `loans`.

Table or column names can vary (`patrons`, `checkouts`, `due_date`) if the same shape holds.

## Validate in the terminal

```bash
psql
```

Then inside `psql`:

```text
\dt
\d members
\d books
\d loans
```
