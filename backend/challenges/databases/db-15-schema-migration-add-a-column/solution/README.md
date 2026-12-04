# Solution — Schema migration

```sql
BEGIN;

ALTER TABLE orders ADD COLUMN delivery_instructions TEXT;

UPDATE orders
SET delivery_instructions = 'Leave at the gate'
WHERE status = 'pending';

COMMIT;
```

Use the backfill text from **your** ticket. Apply with:

```bash
psql -f ~/answers/migration.sql
```

Then **Submit**.
