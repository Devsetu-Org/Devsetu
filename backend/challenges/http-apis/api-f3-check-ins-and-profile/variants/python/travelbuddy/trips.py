"""Trip routes — planted in this lab's fixed starter. Leave alone."""

from __future__ import annotations

from fastapi import APIRouter, Request, Response
from fastapi.responses import JSONResponse

import db

router = APIRouter()


@router.get("/trips")
def get_trips():
    return JSONResponse({"items": db.list_trips()}, status_code=200)


@router.post("/trips")
async def post_trips(request: Request):
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"error": "Body is not valid JSON"}, status_code=400)

    try:
        row = db.create_trip(body.get("name"))
    except ValueError as e:
        if str(e) == "empty_name":
            return JSONResponse(
                {"error": "name is missing, empty, or only whitespace"},
                status_code=422,
            )
        return JSONResponse(
            {"error": "A trip with this name already exists"},
            status_code=409,
        )

    return JSONResponse(row, status_code=201)


@router.get("/trips/{trip_id}")
def get_trip(trip_id: str):
    trip = db.get_trip(trip_id)
    if trip is None:
        return JSONResponse(
            {"error": "No trip exists for the given trip_id"},
            status_code=404,
        )
    return JSONResponse(trip, status_code=200)


@router.patch("/trips/{trip_id}")
async def patch_trip(trip_id: str, request: Request):
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"error": "Body is not valid JSON"}, status_code=400)

    try:
        row = db.update_trip(trip_id, name=body.get("name"))
    except KeyError:
        return JSONResponse(
            {"error": "No trip exists for the given trip_id"},
            status_code=404,
        )
    except ValueError as e:
        if str(e) == "empty_name":
            return JSONResponse(
                {"error": "name is present but empty or only whitespace"},
                status_code=422,
            )
        return JSONResponse(
            {"error": "Another trip already uses this name"},
            status_code=409,
        )

    return JSONResponse(row, status_code=200)


@router.delete("/trips/{trip_id}")
def delete_trip(trip_id: str):
    try:
        db.delete_trip(trip_id)
    except KeyError:
        return JSONResponse(
            {"error": "No trip exists for the given trip_id"},
            status_code=404,
        )
    return Response(status_code=204)
