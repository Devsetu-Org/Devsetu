#!/usr/bin/env python3
"""Yards Core scorecard-service."""

from __future__ import annotations

import os

import uvicorn
from fastapi import FastAPI, Response
from fastapi.responses import JSONResponse

PORT = int(os.environ.get("SCORECARD_PORT", os.environ.get("SCORING_PORT", "8080")))

SCORECARDS = {
    "m_local_t20": {
        "match_id": "m_local_t20",
        "home": "Chennai Corps",
        "away": "Bay XI",
        "runs": 142,
        "wickets": 3,
        "overs": "14.3",
    }
}

app = FastAPI()


def cors_headers() -> dict[str, str]:
    # Broken on purpose: wildcard + credentials (browsers reject this combo).
    return {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
    }


@app.options("/scorecard/{match_id}")
def options_scorecard(match_id: str):
    return Response(status_code=204, headers=cors_headers())


@app.get("/health")
def health() -> dict:
    return {"ok": True}


@app.get("/scorecard/{match_id}")
def get_scorecard(match_id: str):
    card = SCORECARDS.get(match_id)
    if not card:
        return JSONResponse({"error": "missing"}, status_code=404, headers=cors_headers())
    return JSONResponse(card, headers=cors_headers())


def main() -> None:
    print(f"scorecard-service listening on 127.0.0.1:{PORT}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    main()
