#!/usr/bin/env python3
"""Yards Core scoring-service — opaque errors (fix to Problem Details)."""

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


@app.post("/matches/{match_id}/balls")
async def create_ball(match_id: str, request: Request):
    raw = await request.body()
    try:
        payload = json.loads(raw.decode() or "{}")
    except json.JSONDecodeError:
        return send(422, {"error": "bad"})
    store = load_store()
    match = store["matches"].get(match_id)
    if not match:
        return send(404, {"error": "bad"})
    if match.get("status") != "live":
        return send(422, {"error": "bad"})
    runs = payload.get("runs")
    if not isinstance(runs, int) or runs < 0 or runs > 6:
        return send(422, {"error": "bad"})
    legal = not bool(payload.get("is_wide") or payload.get("is_noball"))
    if legal and int(match.get("legal_balls_in_over") or 0) >= 6:
        return send(422, {"error": "bad"})
    ball = {"id": "b_" + uuid.uuid4().hex[:8], "runs": runs, "legal": legal}
    match.setdefault("balls", []).append(ball)
    if legal:
        match["legal_balls_in_over"] = int(match.get("legal_balls_in_over") or 0) + 1
    save_store(store)
    return send(201, {"ball": ball})


def main():
    print(f"scoring-service listening on 127.0.0.1:{PORT}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    main()
