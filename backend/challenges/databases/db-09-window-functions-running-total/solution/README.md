# Solution — Build the Weekly Founders Report

```sql
WITH scoped AS (
  SELECT v.name AS venue_name, b.status, b.total_cents
  FROM bookings b
  JOIN shows sh ON sh.id = b.show_id
  JOIN venues v ON v.id = sh.venue_id
  WHERE date(b.created_at) >= '2026-11-24'
    AND date(b.created_at) <= '2026-11-30'
    AND b.status IN ('confirmed', 'refunded')
)
SELECT
  venue_name,
  COALESCE(SUM(CASE WHEN status = 'confirmed' THEN total_cents END), 0) AS revenue_cents,
  CAST(SUM(CASE WHEN status = 'refunded' THEN 1 ELSE 0 END) AS REAL)
    / COUNT(*) AS refund_rate
FROM scoped
GROUP BY venue_name
ORDER BY revenue_cents DESC, venue_name;
```
