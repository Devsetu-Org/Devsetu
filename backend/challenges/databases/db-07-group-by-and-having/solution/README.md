# Solution — Find Customers Who Spend Above Average

```sql
WITH spend AS (
  SELECT c.id, c.name, SUM(b.total_cents) AS lifetime_cents
  FROM customers c
  JOIN bookings b ON b.customer_id = c.id AND b.status = 'confirmed'
  GROUP BY c.id, c.name
)
SELECT id AS customer_id, name, lifetime_cents
FROM spend
WHERE lifetime_cents > (SELECT AVG(lifetime_cents) FROM spend)
ORDER BY lifetime_cents DESC, customer_id;
```
