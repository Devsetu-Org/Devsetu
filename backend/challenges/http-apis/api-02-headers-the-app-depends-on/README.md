# Headers the App Depends On

Priya's organiser form creates a match but never navigates to it — the UI expects a `Location` header. Mobile and partner clients also need honest `Content-Type` / `Accept` handling.

## Layout

- `match-service/` — HTTP service for creating and reading matches
- Pick a language in the toolbar; the starter for that language loads here

## Useful routes

- `GET /health`
- `POST /matches` — create a match (JSON body)
- `GET /matches/{id}` — fetch a match

Planted league id: `league_chennai_corp`.

Edit the service, then **Submit**.
