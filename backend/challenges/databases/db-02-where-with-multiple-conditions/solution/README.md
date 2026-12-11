# Solution — Print the Guest List for a Private Screening

```sql
SELECT
  c.name AS customer_name,
  s.row_label,
  s.seat_number,
  b.id AS booking_id
FROM bookings b
JOIN booking_seats bs ON bs.booking_id = b.id
JOIN seats s ON s.id = bs.seat_id
JOIN customers c ON c.id = b.customer_id
WHERE b.show_id = 'show_galaxy_fri_1930'
  AND b.status = 'confirmed'
ORDER BY s.row_label, s.seat_number, b.id;
```
