# Solution — Headers the App Depends On

The starter created matches with **200** and no `Location`, returned HTML on errors, ignored `Accept`, and accepted `text/plain` on writes.

## Fix

1. Successful `POST /matches` → **201** + `Location: /matches/{id}` (+ JSON body).
2. JSON success and error paths use `Content-Type: application/json`.
3. If `Accept` cannot be satisfied (e.g. `application/xml` on a JSON-only GET) → **406**.
4. Wrong `Content-Type` on create (e.g. `text/plain`) → **415**.

Language notes: `solution/python/README.md`, `solution/go/README.md`.

**Submit** in the editor.
