#!/usr/bin/env python3
"""Unversioned float overs — add v1/v2."""

from __future__ import annotations

import json
import os
from pathlib import Path

import uvicorn
from fastapi import FastAPI
from fastapi.responses import JSONResponse

PORT = int(os.environ.get("SCORECARD_PORT", os.environ.get("SCORING_PORT", "8080")))
STORE_PATH = Path(os.environ.get("STORE_PATH", "data/store.json"))

app = FastAPI()


def load():
    return json.loads(STORE_PATH.read_text())


@app.get("/health")
def health():
    return {"ok": True}


@app.get("/scorecard/m_local_t20")
@app.get("/matches/m_local_t20/scorecard")
def scorecard():
    # Broken: single unversioned float
    balls = int(load()["match"]["balls_bowled"])
    overs = balls // 6 + (balls % 6) / 10.0
    return {"match_id": "m_local_t20", "overs": overs}


def main():
    print(f"scorecard-service listening on 127.0.0.1:{PORT}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    main()
