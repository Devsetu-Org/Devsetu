#!/usr/bin/env python3
"""Yards Core scoring-service — foundations: JSON request/response."""

from __future__ import annotations

import json
import os
from pathlib import Path

import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, Response

PORT = int(os.environ.get("SCORING_PORT", "8080"))
STORE_PATH = Path(os.environ.get("STORE_PATH", "data/store.json"))

app = FastAPI()


def load_store() -> dict:
    return json.loads(STORE_PATH.read_text())


def save_store(store: dict) -> None:
    STORE_PATH.write_text(json.dumps(store, indent=2) + "\n")


@app.get("/health")
def health() -> dict:
    return {"ok": True}


@app.get("/matches/{match_id}")
def get_match(match_id: str):
    store = load_store()
    match = store["matches"].get(match_id)
    if not match:
        return JSONResponse({"error": "missing"}, status_code=404)
    return match


@app.post("/matches/{match_id}/balls")
async def create_ball(match_id: str, request: Request):
    # TODO(api-f3): read body, parse JSON (bad JSON → 400)
    # TODO(api-f3): validate runs 0..6; persist ball; return 201 + application/json
    #               with {"ball": {"id": "...", "runs": N, ...}}
    # Broken on purpose: forgets Content-Type when returning JSON-ish body.
    body = json.dumps({"error": "POST /balls not implemented"}).encode()
    return Response(content=body, status_code=500, media_type=None)


def main() -> None:
    if not STORE_PATH.exists():
        raise SystemExit(f"store missing: {STORE_PATH}")
    print(f"scoring-service listening on 127.0.0.1:{PORT}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    main()
