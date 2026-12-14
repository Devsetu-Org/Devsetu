# Start the TravelBuddy Server

You're building TravelBuddy for yourself. This is the first step: turn the starter into a process that stays up.

1. Keep the server running and listening on `127.0.0.1` at `TRAVELBUDDY_PORT` (default `8080`).
2. Answer `GET /health` with status **200** and `{"ok": true}`.

Then **Submit**. Submit starts your server and calls `/health` for you.
