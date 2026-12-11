# Solution — Track Opening-Night Sales Hour by Hour

Use `COUNT(*) OVER (...)` for the running sales series and `RANK() OVER (PARTITION BY city ...)` for the top movie per city. Filter to the ticket's movie and night. Prefer one row per city (rank = 1).
