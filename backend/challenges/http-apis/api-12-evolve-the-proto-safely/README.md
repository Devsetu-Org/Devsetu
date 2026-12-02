# Evolve the Proto Safely

Add `is_captain` additively. Do not reuse field numbers. Old and new clients must both work.

## Layout

- `protos/match/v1/match.proto`
- `match-service/` — serve PlayingXI including captain when present
- `answers/proto-evolution.md` — short note on reusing field number 3

Edit proto + service (+ answers), then **Submit**.
