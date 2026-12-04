# Solution — Get Oriented in the Booking Database

You are in **`psql`** on the ShowSpot Postgres database (`showspot`). This shift is about **seeing** the data, not joining it.

Useful meta-commands (psql):

| Command | What it does |
| --- | --- |
| `\dt` | Lists tables |
| `\d tablename` | Describes one table (columns, types, PK / FK) |
| `\x` | Toggles expanded display |

## Explore (Investigation)

```sql
\dt
\d venues
\d customers
\d movies
\d bookings
\d seats

SELECT COUNT(*) FROM venues;
-- 3

SELECT id, name, city FROM venues;
SELECT name FROM venues WHERE city = 'Hyderabad';
-- Forum Screens

SELECT name FROM customers WHERE phone = '9876543210';
-- Ria Mehta

SELECT COUNT(*) FROM bookings WHERE status = 'cancelled';
-- 3
```

### Keys (primary & foreign)

A **primary key** uniquely identifies a row. A **foreign key** is a column that stores another table’s primary key so rows can link later (you still do not JOIN in this lab).

```text
\d bookings
-- Primary key: id
-- Foreign keys include show_id → shows(id), customer_id → customers(id)

\d seats
-- Foreign key: venue_id → venues(id)
```

Or open the **Schema** / **ER Diagram** tabs: PK is marked on `id`; FK notes say `FK → shows` / `FK → venues`.

Investigation answers for Keys:

| Field | Answer |
| --- | --- |
| Primary key on `bookings` | `id` |
| `bookings.show_id` points at | `shows` |
| `seats.venue_id` points at | `venues` |

```sql
SELECT runtime_min FROM movies WHERE title = 'Neon Express';
-- 128
```

Fill every **Investigation** field.

## SQL tab — `query.sql`

In the **SQL** tab (autosaves to `~/answers/query.sql`), list every movie:

```sql
SELECT id, title, runtime_min
FROM movies
ORDER BY title;
```

Submit checks Investigation against the seeded database and runs `query.sql`.
