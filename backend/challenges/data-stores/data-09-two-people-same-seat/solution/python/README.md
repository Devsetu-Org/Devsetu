# Solution — Stop Two People Booking the Same Seat

Add a uniqueness guarantee for seat-per-show (e.g. `show_seat_locks(show_id, seat_id)` filled in the same transaction as `booking_seats`). Catch unique violations → **409**. Never commit a booking without its seats (or roll back).
