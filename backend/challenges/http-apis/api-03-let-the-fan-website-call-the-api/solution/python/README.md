# Solution — CORS (Python)

In `scorecard-service/main.py`, build CORS headers from the request `Origin`:

```python
def _cors_headers(self) -> dict | None:
    origin = self.headers.get("Origin") or ""
    if origin != FAN_ORIGIN:
        return None
    return {
        "Access-Control-Allow-Origin": FAN_ORIGIN,
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
        "Vary": "Origin",
    }
```

Only attach these headers when the origin matches. Never return `*`.
