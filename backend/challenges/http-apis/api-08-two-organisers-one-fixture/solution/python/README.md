# Solution — Add ETags for Concurrent Edits

`db.py` keeps a `version` on each trip and stop, and bumps the **trip**
version whenever a stop on that trip changes. Format headers with
`db.etag(version)` → `"1"`, `"2"`, …

## Trip reads and writes — `trips.py`

- `GET /trips/{id}` → `ETag: db.etag(row["version"])`.
- `PATCH /trips/{id}` → require `If-Match`. Missing → **428**. Tag ≠ current
  → **412** `version_mismatch` (no write). Match → update, return new `ETag`.

## Stop list polls — `stops.py`

- Collection tag = parent trip's version.
- `If-None-Match` equal to that tag → **304** empty body.
- Otherwise **200** with the same `ETag` header.

Stop create / visited / rate-limit from earlier labs stay as planted.
