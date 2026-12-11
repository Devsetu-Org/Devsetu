# Solution — Speed Up Booking Search by Phone

```sql
CREATE INDEX idx_customers_phone ON customers (phone);
```

Confirm with `EXPLAIN` / `EXPLAIN ANALYZE` that the phone lookup uses an index scan.
