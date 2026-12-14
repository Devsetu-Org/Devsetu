"""Per-trip SSE hub with heartbeats, event ids, and forward-only resume."""

from __future__ import annotations

import asyncio
import json
from typing import Any

import db
from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, StreamingResponse

router = APIRouter()

_subs: dict[str, set[asyncio.Queue]] = {}
# trip_id -> list of (event_id, payload)
_log: dict[str, list[tuple[str, dict[str, Any]]]] = {}
_seq = 0


def _next_id() -> str:
    global _seq
    _seq += 1
    return str(_seq)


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
    eid = _next_id()
    _log.setdefault(trip_id, []).append((eid, payload))
    # cap log
    if len(_log[trip_id]) > 200:
        _log[trip_id] = _log[trip_id][-200:]
    for q in list(_subs.get(trip_id, ())):
        try:
            q.put_nowait((eid, payload))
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


def _events_after(trip_id: str, after: str | None) -> list[tuple[str, dict[str, Any]]]:
    log = _log.get(trip_id, [])
    if not after:
        return []
    out: list[tuple[str, dict[str, Any]]] = []
    seen = False
    for eid, payload in log:
        if seen:
            out.append((eid, payload))
        elif eid == after:
            seen = True
    # unknown / too-old id → empty catch-up (client may refetch); still a live stream
    return out


@router.get("/trips/{trip_id}/stream")
async def trip_stream(trip_id: str, request: Request):
    if db.get_trip(trip_id) is None:
        return _err(404, "trip_not_found", f"No trip {trip_id}")

    after = request.headers.get("last-event-id") or request.query_params.get("after")
    catchup = _events_after(trip_id, after)
    q = subscribe(trip_id)

    async def gen():
        try:
            for eid, payload in catchup:
                yield f"id: {eid}\ndata: {json.dumps(payload)}\n\n"
            while True:
                if await request.is_disconnected():
                    break
                try:
                    eid, payload = await asyncio.wait_for(q.get(), timeout=1.0)
                    yield f"id: {eid}\ndata: {json.dumps(payload)}\n\n"
                except asyncio.TimeoutError:
                    yield ": ping\n\n"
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
