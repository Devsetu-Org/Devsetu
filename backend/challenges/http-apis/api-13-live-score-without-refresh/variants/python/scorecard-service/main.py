#!/usr/bin/env python3
"""scorecard-service — polling works; SSE stub is broken."""

from __future__ import annotations

import asyncio
import json
import os
import threading
import uuid
from pathlib import Path

import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, StreamingResponse

PORT = int(os.environ.get("SCORECARD_PORT", os.environ.get("SCORING_PORT", "8080")))
STORE_PATH = Path(os.environ.get("STORE_PATH", "data/store.json"))
_lock = threading.Lock()
_subs: dict[str, list] = {}

app = FastAPI()


def load():
    return json.loads(STORE_PATH.read_text())


def save(store):
    STORE_PATH.write_text(json.dumps(store, indent=2) + "\n")


def send(status, body):
    return JSONResponse(body, status_code=status)


@app.get("/health")
def health():
    return {"ok": True}


@app.get("/matches/{match_id}/score")
def score(match_id: str):
    m = load()["matches"].get(match_id)
    if not m:
        return send(404, {"error": "missing"})
    return {"match_id": m["id"], "runs": m["runs"], "wickets": m["wickets"], "balls": m["balls"]}


@app.get("/matches/{match_id}/stream")
async def stream(match_id: str):
    m = load()["matches"].get(match_id)
    if not m:
        return send(404, {"error": "unknown_match"})

    # Broken: open SSE but never emit ball events
    async def gen():
        yield ": connected\n\n"
        await asyncio.sleep(8)

    return StreamingResponse(
        gen(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "Connection": "keep-alive"},
    )


@app.post("/matches/{match_id}/balls")
async def create_ball(match_id: str, request: Request):
    payload = json.loads((await request.body()).decode() or "{}")
    with _lock:
        store = load()
        m = store["matches"].get(match_id)
        if not m:
            return send(404, {"error": "missing"})
        runs = int(payload.get("runs") or 0)
        ball = {"id": "b_" + uuid.uuid4().hex[:8], "runs": runs}
        m["balls"].append(ball)
        m["runs"] = int(m.get("runs") or 0) + runs
        save(store)
        # Broken: does not notify SSE subscribers
        runs_total = m["runs"]
        wickets = m["wickets"]
    return send(201, {"ball": ball, "runs": runs_total, "wickets": wickets})


def main():
    print(f"scorecard-service listening on 127.0.0.1:{PORT}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    main()
