# Solution — Ship v2 Without Breaking Old Tabs

## Versions

- `/v2/trips/...` and `/v2/stops/...` expose `date_at` (ISO-8601 with offset). No free-text `when`.
- `/v1/...` and unversioned routes keep `when` as a string, backed by the same stored timestamp via `travelbuddy/when.py`.
- v1/unversioned send `Deprecation`, `Sunset`, and `Link`. `/v3/...` → **404** Problem Details.

## One store

A v1 write of `"tomorrow 5pm"` appears as `date_at` in v2. A v2 write appears as a formatted `when` in v1 when you still support that. Unparseable v1 `when` → **422** `when_unparseable`.

## Chapter regression on `/v2`

Cursor paging, idempotent create replay, stale `If-Match` → **412**, and CORS preflight from the app origin must still pass. That is the Chapter 2 checkpoint.
