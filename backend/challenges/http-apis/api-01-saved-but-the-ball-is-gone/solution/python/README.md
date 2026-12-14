# Solution — Make the API Tell the Truth

Two honesty fixes in `trips.py` and `stops.py`. **Submit** probes both.

## 1. Creates tell the truth

A failed stop write was answered with **200** `{"saved": true}`. Return a
non-2xx JSON error instead:

```python
except RuntimeError:
    return JSONResponse({"error": "store_write_failed"}, status_code=500)
```

A successful create needs **201** and `Location` (trip and stop):

```python
return JSONResponse(
    row,
    status_code=201,
    headers={"Location": f"/trips/{row['id']}"},
)
```

## 2. Reject non-JSON bodies with **415**

Before reading the body on create/update routes:

```python
ctype = (request.headers.get("content-type") or "").split(";")[0].strip().lower()
if ctype != "application/json":
    return JSONResponse({"error": "unsupported_media_type"}, status_code=415)
```

Do this on every body route. Do not treat `text/plain` as a trip name.
