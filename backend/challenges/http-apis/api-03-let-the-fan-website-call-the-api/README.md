# Let the Fan Website Call the API

The fan site at `https://watch.22yards.test` calls `scorecard-service`. Browsers enforce CORS; a staging "fix" with `*` broke cookies.

## Layout

- `scorecard-service/` — read API the fan site calls
- Pick a language in the toolbar; the starter for that language loads here

## Useful routes

- `GET /health`
- `OPTIONS /scorecard/{match_id}` — preflight
- `GET /scorecard/{match_id}` — scorecard JSON (credentialed from the fan origin)

Planted match id: `m_local_t20`. Allowed fan origin: `https://watch.22yards.test`.

Edit the service, then **Submit**.
