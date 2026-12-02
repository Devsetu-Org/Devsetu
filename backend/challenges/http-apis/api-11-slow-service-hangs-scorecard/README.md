# One Slow Service Hangs Every Scorecard

When match-service stalls, every fan scorecard hangs. Add a deadline and retry only retryable failures.

## Layout

- `match-service/` — upstream XI RPC (supports chaos via header `X-Chaos`)
- `scorecard-service/` — fan HTTP API that must call match-service with a budget

Fan route: `GET /fan/matches/{id}/xi` → uses GetPlayingXI under the hood.

Chaos values: `slow`, `unavailable`, `not_found`, `unavailable_then_ok`.

Edit `scorecard-service`, then **Submit**.
