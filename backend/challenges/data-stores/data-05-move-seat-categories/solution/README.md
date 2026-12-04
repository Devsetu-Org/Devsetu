# Solution — Move Seat Categories Without Downtime

1. **Expand:** `ALTER TABLE seats ADD COLUMN category_v2 TEXT;` (or equivalent additive shape).
2. **Migrate:** backfill `category_v2` from `category` with the ticket mapping; dual-write on new updates.
3. **Contract:** switch reads to `category_v2`, then drop/rename when safe.

Keep `POST /bookings` working throughout. Prefer short transactions and batched updates over one locking rewrite.
