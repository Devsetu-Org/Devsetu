# Solution — Resume the Stream After a Drop

In `stream.py`:

1. Assign a stable monotonic **id** to every stop event; emit `id: …` before `data: …`.
2. Keep a short per-trip event log. On connect, honour `Last-Event-ID` or `?after=` and send **only later** events (forward only).
3. Send a heartbeat (for example `: ping`) about once a second so half-dead tabs notice.
4. Unknown / too-old ids → empty catch-up (live stream continues); do not replay the whole trip.
