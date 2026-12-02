#!/usr/bin/env python3
"""Yards Core scoring-service — foundations: method + path routing."""

from __future__ import annotations

import json
import os
from pathlib import Path

import uvicorn
from fastapi import FastAPI
from fastapi.responses import JSONResponse

PORT = int(os.environ.get("SCORING_PORT", "8080"))
STORE_PATH = Path(os.environ.get("STORE_PATH", "data/store.json"))

app = FastAPI()


def load_store() -> dict:
    return json.loads(STORE_PATH.read_text())


@app.get("/health")
def health() -> dict:
    return {"ok": True}


@app.get("/matches/{match_id}")
def get_match(match_id: str):
    # TODO(api-f2): return 200 match JSON or 404
    return JSONResponse({"error": "routing not implemented"}, status_code=500)


@app.post("/matches/{match_id}")
def post_match(match_id: str):
    # TODO(api-f2): POST /matches/{id} (no further segments) → 405
    return JSONResponse({"error": "routing not implemented"}, status_code=500)


def main() -> None:
    if not STORE_PATH.exists():
        raise SystemExit(f"store missing: {STORE_PATH}")
    print(f"scoring-service listening on 127.0.0.1:{PORT}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    main()
