# The Four Counted Twice

Retries on patchy Wi-Fi double-inserted a four. Honour `Idempotency-Key` on `POST /matches/{id}/balls`.

## Rules

- Missing key → 400/422
- Same key + same body → replay first response, one row
- Same key + different body → 409
- Different keys → two rows

Match: `m_local_t20`. Edit, then **Submit**.
