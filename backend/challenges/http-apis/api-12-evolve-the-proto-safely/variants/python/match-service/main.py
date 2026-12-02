#!/usr/bin/env python3
"""Serves XI but strips is_captain — evolve proto + response."""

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


def load():
    return json.loads(STORE_PATH.read_text())


def public_side(side: dict) -> dict:
    players = []
    for p in side.get("players") or []:
        # Broken for new clients: drops is_captain
        players.append({
            "id": p["id"],
            "name": p["name"],
            "batting_order": p["batting_order"],
            "is_wicket_keeper": p.get("is_wicket_keeper", False),
        })
    return {"team_id": side["team_id"], "team_name": side["team_name"], "players": players}


def send(status, body):
    return JSONResponse(body, status_code=status)


@app.get("/health")
def health():
    return {"ok": True}


@app.post("/match.v1.MatchService/GetPlayingXI")
async def get_playing_xi(request: Request):
    payload = json.loads((await request.body()).decode() or "{}")
    m = load()["matches"].get(payload.get("match_id"))
    if not m:
        return send(404, {"code": "NOT_FOUND"})
    return send(200, {
        "match_id": m["id"],
        "home": public_side(m["home"]),
        "away": public_side(m["away"]),
    })


def main():
    print(f"match-service listening on 127.0.0.1:{PORT}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    main()
