# Solution — Start the TravelBuddy Server

## 1. Add the health check

In `travelbuddy/main.py`:

```python
@app.get("/health")
def health():
    return {"ok": True}
```

## 2. Listen instead of quitting

Replace `raise SystemExit("not listening yet")` in `main()`:

```python
uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")
```

`PORT` already reads `TRAVELBUDDY_PORT` with a default of `8080`.
