# Live Score Without Refresh

Stop polling. Push each ball on an SSE stream scoped to the match.

## Routes

- `GET /health`
- `GET /matches/{id}/stream` — `text/event-stream` (SSE)
- `POST /matches/{id}/balls` — record a ball and notify subscribers

Match: `m_local_t20`. Event data should include `ball` id and a score snapshot.

Edit, then **Submit**.
