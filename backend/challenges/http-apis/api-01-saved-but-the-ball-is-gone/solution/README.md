# Solution — "Saved" but the Ball Is Gone

Status codes are part of the API contract. The starter always wrote **200**, so Meena's app showed "Saved" on failures.

Pick a language in the toolbar; the matching starter loads in the editor.

## Python

In `main.py`, `_send` must call `self.send_response(status)` (not hard-coded `200`).

## Go

In `main.go`, `sendJSON` must call `w.WriteHeader(status)` (not hard-coded `200`).

## Verify

```bash
~/22yards/bin/restart-scoring
# valid four → 201; unknown match → 404; runs=99 → 422; inject note → 5xx
```

Language-specific write-ups: `solution/python/README.md`, `solution/go/README.md`.
