#!/usr/bin/env python3
"""SSE works but reconnect replays everything — fix resume + heartbeats."""

from __future__ import annotations

import asyncio
import json
import os
import queue
import threading
import uuid
from pathlib import Path

import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, StreamingResponse

PORT = int(os.environ.get("SCORECARD_PORT", os.environ.get("SCORING_PORT", "8080")))
STORE_PATH = Path(os.environ.get("STORE_PATH", "data/store.json"))
_lock = threading.Lock()
_subs: dict[str, list[queue.Queue]] = {}

app = FastAPI()


def load():
    return json.loads(STORE_PATH.read_text())


def save(store):
    STORE_PATH.write_text(json.dumps(store, indent=2) + "\n")


def publish(match_id: str, event: dict):
    with _lock:
        for q in list(_subs.get(match_id) or []):
            try:
                q.put_nowait(event)
            except queue.Full:
                pass


def send(status, body):
    return JSONResponse(body, status_code=status)


@app.get("/health")
def health():
    return {"ok": True}


@app.get("/matches/{match_id}/stream")
async def stream(match_id: str, request: Request):
    store = load()
    m = store["matches"].get(match_id)
    if not m:
        return send(404, {"error": "unknown_match"})

    # Broken: ignores Last-Event-ID / after and replays entire history
    _ = request.headers.get("last-event-id")
    q: queue.Queue = queue.Queue()
    with _lock:
        _subs.setdefault(match_id, []).append(q)

    async def gen():
        try:
            for ball in m.get("balls") or []:
                payload = {"ball": ball, "runs": m.get("runs"), "wickets": m.get("wickets")}
                yield f"id: {ball['id']}\nevent: ball\ndata: {json.dumps(payload)}\n\n"
            # Broken: no heartbeats; only live events after full replay
            while True:
                try:
                    ev = await asyncio.to_thread(q.get, True, 30)
                except queue.Empty:
                    break
                bid = (ev.get("ball") or {}).get("id") or "x"
                yield f"id: {bid}\nevent: ball\ndata: {json.dumps(ev)}\n\n"
        finally:
            with _lock:
                lst = _subs.get(match_id) or []
                if q in lst:
                    lst.remove(q)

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
        m.setdefault("balls", []).append(ball)
        m["runs"] = int(m.get("runs") or 0) + runs
        save(store)
        event = {"ball": ball, "runs": m["runs"], "wickets": m.get("wickets", 0)}
    publish(match_id, event)
    return send(201, event)


def main():
    print(f"scorecard-service listening on 127.0.0.1:{PORT}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    main()
