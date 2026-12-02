#!/usr/bin/env python3
"""Yards Core scoring-service."""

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
INJECT_FAIL = "__inject_server_error__"

app = FastAPI()


def load_store() -> dict:
    return json.loads(STORE_PATH.read_text())


def save_store(store: dict) -> None:
    STORE_PATH.parent.mkdir(parents=True, exist_ok=True)
    STORE_PATH.write_text(json.dumps(store, indent=2) + "\n")


def broken_send(status: int, body: dict | list | None = None) -> JSONResponse:
    # Broken on purpose: always responds 200.
    return JSONResponse(body if body is not None else {}, status_code=200)


@app.get("/health")
def health() -> dict:
    return {"ok": True}


@app.get("/matches/{match_id}/balls")
def list_balls(match_id: str):
    store = load_store()
    match = store["matches"].get(match_id)
    if not match:
        return broken_send(404, {"ok": True, "error": "missing"})
    return broken_send(200, {"balls": match.get("balls", [])})


@app.post("/matches/{match_id}/balls")
async def create_ball(match_id: str, request: Request):
    raw_in = await request.body()
    try:
        payload = json.loads(raw_in.decode() or "{}")
    except json.JSONDecodeError:
        return broken_send(422, {"ok": True, "error": "bad json"})

    store = load_store()
    match = store["matches"].get(match_id)
    if not match:
        return broken_send(404, {"ok": True, "ball": None})

    if payload.get("note") == INJECT_FAIL:
        return broken_send(500, {"ok": True, "error": "boom"})

    runs = payload.get("runs")
    if not isinstance(runs, int) or runs < 0 or runs > 6:
        return broken_send(422, {"ok": True, "error": "runs must be 0..6"})

    if match.get("status") != "live":
        return broken_send(422, {"ok": True, "error": "innings not live"})

    ball = {
        "id": "b_" + uuid.uuid4().hex[:10],
        "runs": runs,
        "is_wicket": bool(payload.get("is_wicket", False)),
        "is_wide": bool(payload.get("is_wide", False)),
        "is_noball": bool(payload.get("is_noball", False)),
    }
    match.setdefault("balls", []).append(ball)
    save_store(store)
    return broken_send(201, {"ball": ball})


def main() -> None:
    if not STORE_PATH.exists():
        raise SystemExit(f"store missing: {STORE_PATH}")
    print(f"scoring-service listening on 127.0.0.1:{PORT}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    main()
