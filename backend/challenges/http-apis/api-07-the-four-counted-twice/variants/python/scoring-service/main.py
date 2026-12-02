#!/usr/bin/env python3
"""Always inserts — add Idempotency-Key handling."""

from __future__ import annotations

import json
import os
import uuid
from pathlib import Path

import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

PORT = int(os.environ.get("SCORING_PORT", "8080"))
STORE_PATH = Path(os.environ.get("STORE_PATH", "data/store.json"))

app = FastAPI()


def load_store():
    return json.loads(STORE_PATH.read_text())


def save_store(store):
    STORE_PATH.write_text(json.dumps(store, indent=2) + "\n")


def send(status, body):
    return JSONResponse(body, status_code=status)


@app.get("/health")
def health():
    return {"ok": True}


@app.get("/matches/{match_id}/balls")
def list_balls(match_id: str):
    m = load_store()["matches"].get(match_id)
    if not m:
        return send(404, {"error": "missing"})
    return {"balls": m.get("balls", [])}


@app.post("/matches/{match_id}/balls")
async def create_ball(match_id: str, request: Request):
    # Broken: ignores Idempotency-Key entirely.
    _ = request.headers.get("idempotency-key")
    payload = json.loads((await request.body()).decode() or "{}")
    store = load_store()
    match = store["matches"].get(match_id)
    if not match:
        return send(404, {"error": "missing"})
    runs = payload.get("runs")
    if not isinstance(runs, int) or runs < 0 or runs > 6:
        return send(422, {"error": "runs"})
    ball = {"id": "b_" + uuid.uuid4().hex[:8], "runs": runs}
    match.setdefault("balls", []).append(ball)
    save_store(store)
    return send(201, {"ball": ball})


def main():
    print(f"scoring-service listening on 127.0.0.1:{PORT}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    main()
