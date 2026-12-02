# Fans on the Metro

SSE with heartbeats and resume via `Last-Event-ID` or `?after=`.

## Routes

- `GET /matches/{id}/stream` — SSE; support `Last-Event-ID` / `?after=`
- Heartbeat comments (`: ping`) every few seconds
- `POST /matches/{id}/balls`

Edit, then **Submit**.
