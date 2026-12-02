# Solution — Headers (Go)

In `match-service/main.go`:

- On create, `sendJSON(..., 201, m, map[string]string{"Location": "/matches/" + m.ID})`.
- Replace `sendHTML` error paths with JSON.
- On GET, reject unsatisfiable `Accept` with **406**.
- On POST, reject non-`application/json` `Content-Type` with **415**.
