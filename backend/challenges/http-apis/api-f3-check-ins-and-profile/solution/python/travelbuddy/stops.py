"""Stop routes — wire these to helpers in db.py."""

from __future__ import annotations

from fastapi import APIRouter, Request, Response
from fastapi.responses import JSONResponse

import db

router = APIRouter()


@router.get("/trips/{trip_id}/stops")
def get_stops(trip_id: str):
    try:
        items = db.list_stops(trip_id)
    except KeyError:
        return JSONResponse(
            {"error": "No trip exists for the given trip_id"},
            status_code=404,
        )
    return JSONResponse({"items": items}, status_code=200)


@router.post("/trips/{trip_id}/stops")
async def post_stops(trip_id: str, request: Request):
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"error": "Body is not valid JSON"}, status_code=400)

    try:
        row = db.create_stop(trip_id, body.get("date", ""), body.get("place", ""))
    except KeyError:
        return JSONResponse(
            {"error": "No trip exists for the given trip_id"},
            status_code=404,
        )
    except ValueError as e:
        if str(e) == "duplicate_date":
            return JSONResponse(
                {"error": "This trip already has a stop on this date"},
                status_code=409,
            )
        return JSONResponse(
            {"error": "date or place is missing, empty, or only whitespace"},
            status_code=422,
        )

    return JSONResponse(row, status_code=201)


@router.delete("/stops/{stop_id}")
def delete_stop(stop_id: str):
    try:
        db.delete_stop(stop_id)
    except KeyError:
        return JSONResponse(
            {"error": "No stop exists for the given stop_id"},
            status_code=404,
        )
    return Response(status_code=204)
