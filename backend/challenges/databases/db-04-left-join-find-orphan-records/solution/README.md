# Solution — Report Daily Revenue per Venue

```sql
SELECT
  v.name AS venue_name,
  b.created_at::date AS day,
  COUNT(*) AS booking_count,
  SUM(b.total_cents) AS revenue_cents
FROM bookings b
JOIN shows s ON s.id = b.show_id
JOIN venues v ON v.id = s.venue_id
WHERE b.status = 'confirmed'
  AND b.created_at >= '2026-11-24 00:00:00'
  AND b.created_at <  '2026-12-01 00:00:00'
GROUP BY v.name, b.created_at::date
ORDER BY day, venue_name;
```
