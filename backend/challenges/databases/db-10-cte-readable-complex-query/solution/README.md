# Solution — Fix a Wrong Price and Cancel a Show Safely

```sql
UPDATE shows
SET base_price_cents = <ticket_price>
WHERE id = '<price_show>';

UPDATE shows SET status = 'cancelled' WHERE id = '<cancel_show>';

UPDATE bookings
SET status = 'cancelled'
WHERE show_id = '<cancel_show>' AND status = 'confirmed';
```
