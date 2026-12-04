# Solution — Cancel a Booking While Sales Continue

```sql
BEGIN;
UPDATE bookings SET status = 'cancelled' WHERE id = $1;
DELETE FROM booking_seats WHERE booking_id = $1;
-- refund payment as ticket requires
COMMIT;
```

Avoid table-level locks so other seats keep selling.
