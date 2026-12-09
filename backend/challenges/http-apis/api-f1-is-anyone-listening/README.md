# Start the TaskBuddy Server

TaskBuddy needs one server that the website can call. Ananya started it in `taskbuddy/main.py` (`main.go` for Go), but it prints `not listening yet` and quits.

1. Keep the server running and listening on `127.0.0.1` at `TASKBUDDY_PORT` (default `8080`).
2. Answer `GET /health` with status **200** and `{"ok": true}`.

Then **Submit**. Submit starts your server and calls `/health` for you.
