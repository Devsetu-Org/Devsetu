# Solution — Start the TaskBuddy Server

In `taskbuddy/main.py`, add `@app.get("/health")` returning `{"ok": True}`, then replace `raise SystemExit(...)` in `main()` with `uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")`.
