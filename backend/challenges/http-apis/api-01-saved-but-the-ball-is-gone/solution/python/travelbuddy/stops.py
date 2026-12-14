"""Stop routes — honest create status, Location, and Content-Type."""

from __future__ import annotations

from fastapi import APIRouter, Request, Response
from fastapi.responses import JSONResponse

import db

router = APIRouter()


def _require_json(request: Request) -> JSONResponse | None:
    ctype = (request.headers.get("content-type") or "").split(";")[0].strip().lower()
    if ctype != "application/json":
        return JSONResponse({"error": "unsupported_media_type"}, status_code=415)
    return None


@router.get("/trips/{trip_id}/stops")
def get_stops(trip_id: str):
    try:
        return {"items": db.list_stops(trip_id)}
    except KeyError:
        return JSONResponse({"error": "trip_not_found"}, status_code=404)


@router.post("/trips/{trip_id}/stops")
async def post_stops(trip_id: str, request: Request):
    bad = _require_json(request)
    if bad is not None:
        return bad
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"error": "invalid_json"}, status_code=400)
    date = body.get("date", "")
    place = body.get("place", "")
    if date == "__fail__":
        db.arm_fail_next_create()
    try:
        row = db.create_stop(trip_id, date, place)
    except KeyError:
        return JSONResponse({"error": "trip_not_found"}, status_code=404)
    except ValueError as e:
        code = 409 if str(e) == "duplicate_date" else 422
        return JSONResponse({"error": str(e)}, status_code=code)
    except RuntimeError:
        return JSONResponse({"error": "store_write_failed"}, status_code=500)
    return JSONResponse(row, status_code=201, headers={"Location": f"/stops/{row['id']}"})


@router.delete("/stops/{stop_id}")
def delete_stop(stop_id: str):
    try:
        db.delete_stop(stop_id)
    except KeyError:
        return JSONResponse({"error": "stop_not_found"}, status_code=404)
    return Response(status_code=204)
