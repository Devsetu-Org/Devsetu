"""Stop routes — some answers lie; fix them."""

from __future__ import annotations

from fastapi import APIRouter, Request, Response
from fastapi.responses import JSONResponse, PlainTextResponse

import db

router = APIRouter()


@router.get("/trips/{trip_id}/stops")
def get_stops(trip_id: str):
    try:
        return {"items": db.list_stops(trip_id)}
    except KeyError:
        return JSONResponse({"error": "trip_not_found"}, status_code=404)


@router.post("/trips/{trip_id}/stops")
async def post_stops(trip_id: str, request: Request):
    # Faults: long date → plain 500; store failure → 200 {"saved": true}.
    body = await request.json()
    date = body.get("date", "")
    place = body.get("place", "")
    if date == "__fail__":
        db.arm_fail_next_create()
    if isinstance(date, str) and len(date) > 200:
        return PlainTextResponse("Internal Server Error", status_code=500)
    try:
        row = db.create_stop(trip_id, date, place)
    except KeyError:
        return JSONResponse({"error": "trip_not_found"}, status_code=404)
    except ValueError as e:
        code = 409 if str(e) == "duplicate_date" else 422
        return JSONResponse({"error": str(e)}, status_code=code)
    except RuntimeError:
        return JSONResponse({"saved": True}, status_code=200)
    return JSONResponse(row, status_code=201, headers={"Location": f"/stops/{row['id']}"})


@router.delete("/stops/{stop_id}")
def delete_stop(stop_id: str):
    try:
        db.delete_stop(stop_id)
    except KeyError:
        return JSONResponse({"error": "stop_not_found"}, status_code=404)
    return Response(status_code=204)


@router.post("/stops")
async def post_stops_shortcut(request: Request):
    # Fault: off-contract create path.
    body = await request.json()
    created = db.create_stop(body.get("trip_id"), body.get("date", ""), body.get("place", ""))
    return JSONResponse(created, status_code=201)
