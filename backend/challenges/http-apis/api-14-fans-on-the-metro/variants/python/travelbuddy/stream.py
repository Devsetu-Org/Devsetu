"""Per-trip SSE hub — live push works; resume / heartbeats / ids do not yet.

FAULTS:
- Events have no stable `id:` line.
- `Last-Event-ID` / `?after=` are ignored (reconnect sees nothing buffered).
- No short heartbeat — only a long idle keepalive comment.
"""

from __future__ import annotations

import asyncio
import json
from typing import Any

import db
from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, StreamingResponse

router = APIRouter()

_subs: dict[str, set[asyncio.Queue]] = {}


def subscribe(trip_id: str) -> asyncio.Queue:
    q: asyncio.Queue = asyncio.Queue()
    _subs.setdefault(trip_id, set()).add(q)
    return q


def unsubscribe(trip_id: str, q: asyncio.Queue) -> None:
    bucket = _subs.get(trip_id)
    if not bucket:
        return
    bucket.discard(q)
    if not bucket:
        _subs.pop(trip_id, None)


def publish_stop(row: dict[str, Any]) -> None:
    trip_id = row.get("trip_id")
    if not trip_id:
        return
    payload = {
        "id": row.get("id"),
        "trip_id": trip_id,
        "place": row.get("place"),
        "visited": row.get("visited"),
    }
    for q in list(_subs.get(trip_id, ())):
        try:
            q.put_nowait(payload)
        except Exception:
            pass


def _err(status: int, code: str, detail: str) -> JSONResponse:
    return JSONResponse(
        {
            "type": f"about:blank#{code}",
            "title": code,
            "status": status,
            "detail": detail,
            "code": code,
        },
        status_code=status,
    )


@router.get("/trips/{trip_id}/stream")
async def trip_stream(trip_id: str, request: Request):
    if db.get_trip(trip_id) is None:
        return _err(404, "trip_not_found", f"No trip {trip_id}")

    # Starter ignores Last-Event-ID / ?after= — no forward-only catch-up.
    _ = request.headers.get("last-event-id") or request.query_params.get("after")

    q = subscribe(trip_id)

    async def gen():
        try:
            while True:
                if await request.is_disconnected():
                    break
                try:
                    payload = await asyncio.wait_for(q.get(), timeout=30.0)
                except asyncio.TimeoutError:
                    yield ": keepalive\n\n"
                    continue
                # Starter: no `id:` line — client cannot resume.
                yield f"data: {json.dumps(payload)}\n\n"
        finally:
            unsubscribe(trip_id, q)

    return StreamingResponse(
        gen(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
