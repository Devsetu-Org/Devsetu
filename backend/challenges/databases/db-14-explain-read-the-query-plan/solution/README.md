# Solution — Load My Bookings in One Query

```sql
SELECT b.id AS booking_id, b.status, s.row_label, s.seat_number
FROM bookings b
LEFT JOIN booking_seats bs ON bs.booking_id = b.id
LEFT JOIN seats s ON s.id = bs.seat_id
WHERE b.customer_id = :customer_id
ORDER BY b.created_at, b.id, s.row_label, s.seat_number;
```
