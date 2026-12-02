# gRPC: Who's in the Playing XI?

`scorecard-service` used to scrape awkward REST squad JSON. Define the `match.v1` contract and implement `GetPlayingXI`.

## Layout

- `protos/match/v1/match.proto` — service contract
- `match-service/` — implement the RPC
- JSON Connect-style path used by the lab runner: `POST /match.v1.MatchService/GetPlayingXI`

Seeded match: `m_local_t20`.

Edit `match-service` main, then **Submit**.
