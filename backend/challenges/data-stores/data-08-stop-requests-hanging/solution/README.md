# Solution — Stop Requests Hanging When Bookings Open

- Raise pool size to the ticket budget.
- Set checkout timeout (e.g. 1–2s) → return **503** when exhausted.
- Set `statement_timeout` for slow paths.
- Avoid holding a connection across external I/O.
