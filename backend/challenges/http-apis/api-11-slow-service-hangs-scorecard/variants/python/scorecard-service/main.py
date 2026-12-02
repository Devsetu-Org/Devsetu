#!/usr/bin/env python3
"""Fan scorecard — broken: no deadline / retries everything or hangs."""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request

import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

PORT = int(os.environ.get("SCORECARD_PORT", os.environ.get("SCORING_PORT", "8080")))
UPSTREAM = os.environ.get("MATCH_UPSTREAM", "http://127.0.0.1:8081")

app = FastAPI()


def call_xi(match_id: str, chaos: str = ""):
    # Broken: no timeout, no selective retry.
    req = urllib.request.Request(
        f"{UPSTREAM}/match.v1.MatchService/GetPlayingXI",
        data=json.dumps({"match_id": match_id}).encode(),
        headers={"Content-Type": "application/json", **({"X-Chaos": chaos} if chaos else {})},
        method="POST",
    )
    with urllib.request.urlopen(req) as resp:  # noqa: S310 — lab localhost
        return resp.status, json.load(resp)


def send(status, body):
    return JSONResponse(body, status_code=status)


@app.get("/health")
def health():
    return {"ok": True}


@app.get("/fan/matches/{match_id}/xi")
def fan_xi(match_id: str, request: Request):
    chaos = request.headers.get("x-chaos") or ""
    try:
        status, body = call_xi(match_id, chaos)
        return send(status, body)
    except Exception as e:  # noqa: BLE001
        return send(500, {"error": str(e)})


def main():
    print(f"scorecard-service listening on 127.0.0.1:{PORT} upstream={UPSTREAM}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    main()
