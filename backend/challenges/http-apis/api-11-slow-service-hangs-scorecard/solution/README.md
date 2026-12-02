# Solution — Deadlines & retries

In `scorecard-service`, call upstream with a short timeout (~300–500ms). On timeout return 503/504. Retry UNAVAILABLE / deadline a few times with backoff. Never retry NOT_FOUND (404).
