# Design the Matches Resource

Ravi needs a clean REST matches API for `league_chennai_corp`. The starter still thinks in RPC (`/createMatch`). Replace it with resource routes.

## Layout

- `match-service/` — implement the REST surface below
- Pick a language in the toolbar

## Contract

| Method | Path | Success |
| --- | --- | --- |
| GET | `/leagues/{league_id}/matches` | 200 list |
| POST | `/leagues/{league_id}/matches` | 201 + Location |
| GET | `/matches/{id}` | 200 / 404 |
| PATCH | `/matches/{id}` | 200 (while scheduled) |
| POST | `/matches/{id}/abandon` | 200 → abandoned |

Seeded league: `league_chennai_corp`. Teams: `t_chennai`, `t_bay`.

Edit, then **Submit**.
