#!/usr/bin/env python3
"""Yards Core match-service."""

from __future__ import annotations

import json
import os
import uuid
from pathlib import Path

import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse, JSONResponse

PORT = int(os.environ.get("MATCH_PORT", os.environ.get("SCORING_PORT", "8080")))
STORE_PATH = Path(os.environ.get("STORE_PATH", "data/store.json"))
LEAGUE_ID = "league_chennai_corp"

app = FastAPI()


def load_store() -> dict:
    return json.loads(STORE_PATH.read_text())


def save_store(store: dict) -> None:
    STORE_PATH.parent.mkdir(parents=True, exist_ok=True)
    STORE_PATH.write_text(json.dumps(store, indent=2) + "\n")


def send_html_error(status: int, message: str) -> HTMLResponse:
    # Broken on purpose: errors look like HTML pages, not JSON.
    raw = f"<html><body><h1>{status}</h1><p>{message}</p></body></html>"
    return HTMLResponse(content=raw, status_code=status)


@app.get("/health")
def health() -> dict:
    return {"ok": True}


@app.get("/matches/{match_id}")
def get_match(match_id: str, request: Request):
    accept = (request.headers.get("accept") or "*/*").lower()
    # Broken on purpose: never rejects unsatisfiable Accept.
    _ = accept
    store = load_store()
    match = store["matches"].get(match_id)
    if not match:
        return send_html_error(404, "missing match")
    return JSONResponse(match)


@app.post("/matches")
async def create_match(request: Request):
    ctype = (request.headers.get("content-type") or "").split(";")[0].strip().lower()
    # Broken on purpose: accepts text/plain and other wrong types.
    _ = ctype
    raw = await request.body()
    try:
        payload = json.loads(raw.decode() or "{}")
    except json.JSONDecodeError:
        return send_html_error(422, "bad json")

    home = payload.get("home")
    away = payload.get("away")
    if not isinstance(home, str) or not home.strip() or not isinstance(away, str) or not away.strip():
        return send_html_error(422, "home and away required")

    store = load_store()
    match_id = "m_" + uuid.uuid4().hex[:10]
    match = {
        "id": match_id,
        "league_id": LEAGUE_ID,
        "home": home.strip(),
        "away": away.strip(),
        "venue": str(payload.get("venue") or "").strip(),
    }
    store.setdefault("matches", {})[match_id] = match
    save_store(store)

    # Broken on purpose: 200 and no Location header.
    return JSONResponse(match, status_code=200)


def main() -> None:
    if not STORE_PATH.exists():
        raise SystemExit(f"store missing: {STORE_PATH}")
    print(f"match-service listening on 127.0.0.1:{PORT}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    main()
