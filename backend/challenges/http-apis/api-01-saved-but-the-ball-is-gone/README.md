# "Saved" but the Ball Is Gone

Meena's ground scorer treats every **2xx** as **Saved**. Something in `scoring-service` is lying on the status line when a ball cannot be recorded.

## Layout

- `scoring-service/` — HTTP service that records balls for a match
- Pick a language in the toolbar; the starter for that language loads here

## Useful routes

- `GET /health`
- `GET /matches/{id}/balls`
- `POST /matches/{id}/balls` with a JSON body (e.g. `{"runs":4}`)

Planted live match id: `m_local_t20`.

Edit the service, then **Submit**.
