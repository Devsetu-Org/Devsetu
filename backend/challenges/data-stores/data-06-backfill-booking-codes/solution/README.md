# Solution — Backfill Booking Codes Without Blocking Sales

Batch:

```sql
UPDATE bookings SET code = 'BK-' || id
WHERE id IN (
  SELECT id FROM bookings WHERE code IS NULL ORDER BY id LIMIT 500
);
```

Repeat until no NULL codes remain. Ensure uniqueness. Do not lock the whole table for one statement covering every row.
