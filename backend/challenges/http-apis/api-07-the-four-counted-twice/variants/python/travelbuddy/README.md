# Make Stop Writes Safe to Retry

After cursor paging: make stop writes safe under retries in `stops.py` —
`Idempotency-Key` on create, set-state `visited` (not toggle), defined
second `DELETE`. See `openapi.yaml` (API Spec tab).
