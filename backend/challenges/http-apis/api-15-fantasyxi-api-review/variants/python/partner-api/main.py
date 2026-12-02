#!/usr/bin/env python3
"""partner-api — planted regressions across Ch1–Ch2. Fix until checklist is green."""

from __future__ import annotations

import json
import os
import uuid
from pathlib import Path

import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

PORT = int(os.environ.get("PARTNER_PORT", os.environ.get("SCORING_PORT", "8080")))
STORE_PATH = Path(os.environ.get("STORE_PATH", "data/store.json"))

app = FastAPI()


def load():
    return json.loads(STORE_PATH.read_text())


def save(store):
    STORE_PATH.write_text(json.dumps(store, indent=2) + "\n")


def send(status, body, headers=None):
    return JSONResponse(body, status_code=status, headers=headers or None)


@app.get("/health")
def health():
    return {"ok": True}


@app.get("/v2/scorecard/{match_id}")
def v2_scorecard(match_id: str):
    store = load()
    m = store["matches"].get(match_id)
    if not m:
        return send(404, {"error": "missing"})
    # Broken: still float overs on v2
    balls = int(m.get("balls_bowled") or 0)
    overs = balls // 6 + (balls % 6) / 10.0
    return {"match_id": match_id, "overs": overs}


@app.get("/leagues/{league_id}/matches")
def list_fixtures(league_id: str, page: int = 1, limit: int = 3):
    store = load()
    items = sorted(store.get("fixtures") or [], key=lambda x: (x["scheduled_at"], x["id"]))
    start = (page - 1) * limit
    return {"items": items[start:start + limit], "page": page}


@app.get("/matches/{match_id}")
def get_match(match_id: str):
    m = load()["matches"].get(match_id)
    if not m:
        return send(404, {"error": "missing"})
    # Broken: no ETag
    pub = {k: v for k, v in m.items() if k not in ("version", "balls")}
    return send(200, pub)


@app.post("/leagues/{league_id}/matches")
async def create_fixture(league_id: str, request: Request):
    payload = json.loads((await request.body()).decode() or "{}")
    store = load()
    # Broken: 200 no Location
    mid = "m_" + uuid.uuid4().hex[:8]
    m = {
        "id": mid,
        "league_id": league_id,
        "venue": payload.get("venue") or "",
        "scheduled_at": payload.get("scheduled_at") or "2026-12-20T10:00:00Z",
        "status": "scheduled",
        "version": 1,
        "balls_bowled": 0,
        "balls": [],
    }
    store["matches"][mid] = m
    save(store)
    return send(200, m)


@app.post("/matches/{match_id}/balls")
async def create_ball(match_id: str, request: Request):
    raw = await request.body()
    try:
        payload = json.loads(raw.decode() or "{}")
    except json.JSONDecodeError:
        return send(422, {"error": "bad"})
    store = load()
    # Broken: always 200; ignores idempotency; opaque errors
    m = store["matches"].get(match_id)
    if not m:
        return send(200, {"ok": True, "error": "bad"})
    runs = payload.get("runs")
    if not isinstance(runs, int) or runs < 0 or runs > 6:
        return send(200, {"error": "bad"})
    ball = {"id": "b_" + uuid.uuid4().hex[:8], "runs": runs}
    m.setdefault("balls", []).append(ball)
    save(store)
    return send(200, {"ball": ball})


@app.patch("/matches/{match_id}")
async def patch_match(match_id: str, request: Request):
    payload = json.loads((await request.body()).decode() or "{}")
    store = load()
    m = store["matches"].get(match_id)
    if not m:
        return send(404, {"error": "missing"})
    # Broken: ignores If-Match
    _ = request.headers.get("if-match")
    if "venue" in payload:
        m["venue"] = payload["venue"]
    m["version"] = int(m.get("version") or 1) + 1
    save(store)
    pub = {k: v for k, v in m.items() if k not in ("version", "balls")}
    return send(200, pub)


def main():
    print(f"partner-api listening on 127.0.0.1:{PORT}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    main()
