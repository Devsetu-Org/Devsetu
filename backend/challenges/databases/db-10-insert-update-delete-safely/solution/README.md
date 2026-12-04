# Solution — Refund a Booking All or Nothing

```sql
BEGIN;
INSERT INTO refunds (id, booking_id, payment_id, amount_cents, created_at) VALUES (...);
UPDATE payments SET status = 'refunded' WHERE booking_id = :id;
UPDATE bookings SET status = 'refunded' WHERE id = :id;
DELETE FROM booking_seats WHERE booking_id = :id;
COMMIT;
```
