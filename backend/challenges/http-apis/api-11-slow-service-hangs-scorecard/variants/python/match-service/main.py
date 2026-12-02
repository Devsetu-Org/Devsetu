#!/usr/bin/env python3
"""Upstream match-service with chaos hooks for api-11."""

from __future__ import annotations

import json
import os
import time
from pathlib import Path

import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

PORT = int(os.environ.get("MATCH_PORT", "8081"))
STORE_PATH = Path(os.environ.get("STORE_PATH", "data/store.json"))
_unavail_hits: dict[str, int] = {}

app = FastAPI()


def load():
    return json.loads(STORE_PATH.read_text())


def send(status, body):
    return JSONResponse(body, status_code=status)


@app.get("/health")
def health():
    return {"ok": True}


@app.post("/match.v1.MatchService/GetPlayingXI")
async def get_playing_xi(request: Request):
    global _unavail_hits
    payload = json.loads((await request.body()).decode() or "{}")
    chaos = (request.headers.get("x-chaos") or "").strip()
    mid = payload.get("match_id") or ""
    if chaos == "slow":
        time.sleep(2.0)
    if chaos == "not_found":
        return send(404, {"code": "NOT_FOUND", "message": "match missing"})
    if chaos == "unavailable":
        return send(503, {"code": "UNAVAILABLE", "message": "upstream down"})
    if chaos == "unavailable_then_ok":
        key = mid or "default"
        _unavail_hits[key] = _unavail_hits.get(key, 0) + 1
        if _unavail_hits[key] <= 2:
            return send(503, {"code": "UNAVAILABLE", "message": "blip"})
    m = load()["matches"].get(mid)
    if not m:
        return send(404, {"code": "NOT_FOUND", "message": "match missing"})
    return send(200, {"match_id": mid, "home": m["home"], "away": m["away"]})


def main():
    print(f"match-service listening on 127.0.0.1:{PORT}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    main()
