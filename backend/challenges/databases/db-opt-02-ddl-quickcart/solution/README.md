# Solution — Optional: CREATE TABLE for Maple Library

Four tables, three foreign keys. Common aliases (`patrons`, `checkouts`) are fine if the same links exist.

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
