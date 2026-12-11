# Solution — Optional: ER-model Maple Library

## Investigation

**Entities:** `members`, `authors`, `books`, `loans`.

**Author:** separate `authors` table. `books.author_id` → `authors.id` (1:N).

**Loan:** separate `loans` table with `member_id`, `book_id`, and `due_on`.

**Email:** column on `members`. Not its own entity.

## Relationship notes (example)

- Primary keys: `members.id`, `authors.id`, `books.id`, `loans.id`
- authors 1—N books (`books.author_id`)
- members 1—N loans (`loans.member_id`)
- books 1—N loans (`loans.book_id`)

Next optional lab: turn this into `CREATE TABLE` DDL.
