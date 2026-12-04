# Solution — Handle a Seat Hold That Expires Mid-Payment

On confirm/charge, `SELECT … FOR UPDATE` the hold/booking and check `hold_expires_at > now()`. If expired → **409**/fail and release. Successful confirm clears the hold and writes seats in one transaction.
