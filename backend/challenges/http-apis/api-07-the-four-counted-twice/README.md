# Make Stop Writes Safe to Retry

Cursor paging is done. Make stop create / visited / delete safe under
retries: `Idempotency-Key`, set-state `visited`, defined second **404**.
