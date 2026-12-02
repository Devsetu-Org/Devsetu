#!/usr/bin/env python3
"""Offset paging (broken under inserts). Switch to cursors."""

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


def send(status, body):
    return JSONResponse(body, status_code=status)


@app.get("/health")
def health():
    return {"ok": True}


@app.get("/leagues/{league_id}/matches")
def list_matches(league_id: str, page: int = 1, limit: int = 5):
    store = load_store()
    items = sorted(store["matches"].values(), key=lambda m: (m["scheduled_at"], m["id"]))
    # Broken: offset paging
    start = max(0, (page - 1) * limit)
    chunk = items[start:start + limit]
    return {"items": chunk, "page": page, "limit": limit}


@app.get("/matches/{match_id}")
def get_match(match_id: str):
    m = load_store()["matches"].get(match_id)
    return send(200, m) if m else send(404, {"error": "missing"})


@app.post("/leagues/{league_id}/matches")
async def insert_match(league_id: str, request: Request):
    # helper for concurrent-insert probe
    payload = json.loads((await request.body()).decode() or "{}")
    store = load_store()
    mid = payload.get("id") or ("m_ins_" + os.urandom(3).hex())
    m = {
        "id": mid,
        "league_id": league_id,
        "scheduled_at": payload.get("scheduled_at") or "2026-11-01T00:00:00Z",
        "venue": payload.get("venue") or "Inserted",
        "status": "scheduled",
    }
    store["matches"][mid] = m
    save_store(store)
    return send(201, m)


def main():
    print(f"match-service listening on 127.0.0.1:{PORT}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    main()
