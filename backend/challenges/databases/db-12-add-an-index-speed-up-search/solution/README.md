# Solution — Find Why the Seat Map Is Slow

Run `EXPLAIN (ANALYZE, BUFFERS)` on the seat-map query. Add an index that matches the join/filter (often on `booking_seats(booking_id)` / show linkage via bookings). Re-EXPLAIN to confirm an index scan.
