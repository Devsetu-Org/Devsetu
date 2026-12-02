#!/usr/bin/env python3
"""match-service — REST squad scrape still wins; implement GetPlayingXI RPC."""

from __future__ import annotations

import json
import os
from pathlib import Path

import uvicorn
from fastapi import FastAPI
from fastapi.responses import JSONResponse

PORT = int(os.environ.get("MATCH_PORT", os.environ.get("SCORING_PORT", "8080")))
STORE_PATH = Path(os.environ.get("STORE_PATH", "data/store.json"))

app = FastAPI()


def load():
    return json.loads(STORE_PATH.read_text())


@app.get("/health")
def health():
    return {"ok": True}


@app.get("/matches/{match_id}/squad")
def squad(match_id: str):
    # Fragile REST scrape path scorecard used to call.
    m = load()["matches"].get(match_id)
    if not m:
        return JSONResponse({"error": "missing"}, status_code=404)
    # Deliberately awkward shape that breaks when renamed.
    return {"squadHome": m["home"], "squadAway": m["away"]}


@app.post("/match.v1.MatchService/GetPlayingXI")
@app.post("/rpc/match.v1.MatchService/GetPlayingXI")
async def get_playing_xi():
    # Broken: unimplemented
    return JSONResponse(
        {"code": "unimplemented", "message": "GetPlayingXI not implemented"},
        status_code=501,
    )


def main():
    print(f"match-service listening on 127.0.0.1:{PORT}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    main()
