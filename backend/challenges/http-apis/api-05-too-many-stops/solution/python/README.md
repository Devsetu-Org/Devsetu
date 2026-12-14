# Solution — Slow Down the Hammering Client

On `POST /trips/{trip_id}/stops`, after Idempotency-Key replay, call
`db.rate_check("stops:create")`.

- Allowed → create as usual and `idem_finish`.
- Denied → **429** with `code` `rate_limited` and `Retry-After` (seconds).
  Create nothing; do not finish an idempotency record.
- Do not rate-limit `GET`.

Replay of a stored create must run before the rate check so it does not
consume a slot.
