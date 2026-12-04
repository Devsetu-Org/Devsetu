# Solution — Find a Customer's Cancelled Bookings at Galaxy Mall

`bookings` stores ids. Join to the tables that hold the details, then filter.

```sql
SELECT
  b.id AS booking_id,
  m.title AS movie_title,
  s.starts_at,
  b.created_at
FROM bookings b
JOIN customers c ON c.id = b.customer_id
JOIN shows s ON s.id = b.show_id
JOIN movies m ON m.id = s.movie_id
JOIN venues v ON v.id = s.venue_id
WHERE c.phone = '9876543210'
  AND v.name = 'Galaxy Mall Cinema'
  AND b.status = 'cancelled'
  AND b.created_at >= '2026-11-28 00:00:00'
  AND b.created_at <  '2026-11-30 00:00:00'
ORDER BY b.created_at, b.id;
```

Submit runs this against the seeded ShowSpot **Postgres** database.
