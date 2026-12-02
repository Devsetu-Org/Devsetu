#!/usr/bin/env python3
"""No ETag — last write wins. Add If-Match."""

from __future__ import annotations

import json
import os
from pathlib import Path

import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

PORT = int(os.environ.get("MATCH_PORT", os.environ.get("SCORING_PORT", "8080")))
STORE_PATH = Path(os.environ.get("STORE_PATH", "data/store.json"))

app = FastAPI()


def load_store():
    return json.loads(STORE_PATH.read_text())


def save_store(store):
    STORE_PATH.write_text(json.dumps(store, indent=2) + "\n")


def send(status, body, headers=None):
    return JSONResponse(body, status_code=status, headers=headers or None)


@app.get("/health")
def health():
    return {"ok": True}


@app.get("/matches/{match_id}")
def get_match(match_id: str):
    m = load_store()["matches"].get(match_id)
    if not m:
        return send(404, {"error": "missing"})
    # Broken: no ETag
    return send(200, {k: v for k, v in m.items() if k != "version"})


@app.patch("/matches/{match_id}")
async def patch_match(match_id: str, request: Request):
    payload = json.loads((await request.body()).decode() or "{}")
    store = load_store()
    m = store["matches"].get(match_id)
    if not m:
        return send(404, {"error": "missing"})
    # Broken: always overwrites, ignores If-Match
    _ = request.headers.get("if-match")
    if "venue" in payload:
        m["venue"] = payload["venue"]
    if "scheduled_at" in payload:
        m["scheduled_at"] = payload["scheduled_at"]
    m["version"] = int(m.get("version") or 1) + 1
    save_store(store)
    return send(200, {k: v for k, v in m.items() if k != "version"})


def main():
    print(f"match-service listening on 127.0.0.1:{PORT}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    main()
