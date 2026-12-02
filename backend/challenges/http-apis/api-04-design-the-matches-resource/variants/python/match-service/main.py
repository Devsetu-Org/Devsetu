#!/usr/bin/env python3
"""Yards Core match-service — RPC stubs; implement REST."""

from __future__ import annotations

import json
import os
import uuid
from pathlib import Path

import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

PORT = int(os.environ.get("MATCH_PORT", os.environ.get("SCORING_PORT", "8080")))
STORE_PATH = Path(os.environ.get("STORE_PATH", "data/store.json"))
LEAGUE = "league_chennai_corp"

app = FastAPI()


def load_store():
    return json.loads(STORE_PATH.read_text())


def save_store(store):
    STORE_PATH.parent.mkdir(parents=True, exist_ok=True)
    STORE_PATH.write_text(json.dumps(store, indent=2) + "\n")


@app.get("/health")
def health():
    return {"ok": True}


@app.get("/listMatches")
def list_matches_rpc():
    # Broken: only RPC-ish list exists under wrong path.
    store = load_store()
    return {"matches": list(store.get("matches", {}).values())}


@app.post("/createMatch")
async def create_match_rpc(request: Request):
    # Legacy RPC stub — grader does not call this.
    raw = await request.body()
    try:
        payload = json.loads(raw.decode() or "{}")
    except json.JSONDecodeError:
        return JSONResponse({"error": "bad"}, status_code=422)
    store = load_store()
    mid = "m_" + uuid.uuid4().hex[:10]
    m = {
        "id": mid,
        "league_id": LEAGUE,
        "home_team_id": payload.get("home_team_id"),
        "away_team_id": payload.get("away_team_id"),
        "venue": payload.get("venue") or "",
        "scheduled_at": payload.get("scheduled_at") or "",
        "status": "scheduled",
    }
    store.setdefault("matches", {})[mid] = m
    save_store(store)
    return JSONResponse(m, status_code=200)


@app.post("/update")
def update_rpc():
    return {"error": "legacy"}


# TODO(api-04): add REST routes — GET/POST /matches, GET/PATCH /matches/{id}


def main():
    if not STORE_PATH.exists():
        raise SystemExit(f"store missing: {STORE_PATH}")
    print(f"match-service listening on 127.0.0.1:{PORT}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    main()
