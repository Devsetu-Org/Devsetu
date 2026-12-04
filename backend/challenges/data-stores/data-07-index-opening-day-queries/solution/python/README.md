# Solution — Index the Queries Opening Day Will Hit

```sql
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_customers_phone ON customers (phone);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_bookings_customer ON bookings (customer_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_bookings_show ON bookings (show_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_booking_seats_seat ON booking_seats (seat_id);
```

Re-EXPLAIN to confirm index scans.
