# Solution — "Saved" but the Ball Is Gone (Python)

The scorer app treats **any 2xx** as success. `Handler._send` ignored the `status` argument and always called `send_response(200)`.

## Fix

In `~/22yards/scoring-service/main.py`, send the real status:

```python
def _send(self, status: int, body: dict | list | None = None) -> None:
    raw = b"" if body is None else json.dumps(body).encode()
    self.send_response(status)
    self.send_header("Content-Type", "application/json")
    self.send_header("Content-Length", str(len(raw)))
    self.end_headers()
    if raw:
        self.wfile.write(raw)
```

Optional cleanup: on failures, drop `"ok": true` from the JSON so clients do not see a success-shaped body.

## Restart and check

```bash
~/22yards/bin/restart-scoring
curl -sS -o /dev/null -w '%{http_code}\n' -X POST \
  -H 'Content-Type: application/json' -d '{"runs":4}' \
  http://127.0.0.1:8080/matches/m_local_t20/balls
# 201
curl -sS -o /dev/null -w '%{http_code}\n' -X POST \
  -H 'Content-Type: application/json' -d '{"runs":1}' \
  http://127.0.0.1:8080/matches/m_missing/balls
# 404
```

Then **Submit**.
