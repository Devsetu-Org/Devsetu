# Solution — Investigate Maple Library's Paper Ledgers

## Entities

`members`, `authors`, `books`, `loans` (comma-separated; case-insensitive).

## Modelling choices

- **Author:** separate `authors` table; each book points at one author.
- **Loan:** a `loans` table (member, book, due date).
- **Email:** column on `members`.

## Relationships

- One author → many books (`books.author_id` → `authors`)
- One member → many loans (`loans.member_id` → `members`)
- One book → many loans (`loans.book_id` → `books`)

Next optional lab: open-ended practice — build that schema in Postgres (no Submit).
