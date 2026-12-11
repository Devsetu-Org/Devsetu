# Solution — Add a Convenience Fee to Bookings

```sql
ALTER TABLE bookings
  ADD COLUMN convenience_fee_cents INTEGER NOT NULL DEFAULT 0;

UPDATE bookings
SET convenience_fee_cents = <fee>
WHERE id = '<named_booking>';
```
