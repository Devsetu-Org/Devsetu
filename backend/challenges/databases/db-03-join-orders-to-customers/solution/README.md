# Solution — Find Payments With No Booking

```sql
-- Orphan payments
SELECT p.id AS payment_id, p.amount_cents, p.created_at
FROM payments p
LEFT JOIN bookings b ON b.id = p.booking_id
WHERE p.status = 'captured'
  AND b.id IS NULL
ORDER BY p.created_at, p.id;

-- Never-sold seats at Galaxy Mall
SELECT s.id AS seat_id, v.name AS venue_name, s.row_label, s.seat_number
FROM seats s
JOIN venues v ON v.id = s.venue_id
LEFT JOIN booking_seats bs ON bs.seat_id = s.id
WHERE v.name = 'Galaxy Mall Cinema'
  AND bs.seat_id IS NULL
ORDER BY s.id;
```
