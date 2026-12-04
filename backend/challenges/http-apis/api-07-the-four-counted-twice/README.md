# Stop Flaky Retries From Doubling Stops

Require `Idempotency-Key` on stop create, make mark-visited set `visited` (not toggle), and give a repeated DELETE a **404** — not a crash.
