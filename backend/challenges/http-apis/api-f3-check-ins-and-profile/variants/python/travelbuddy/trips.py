"""Trip routes."""

from __future__ import annotations

from fastapi import APIRouter, Request, Response
from fastapi.responses import JSONResponse

import db

router = APIRouter()


@router.get("/trips")
def get_trips():
    return {"items": db.list_trips()}


@router.post("/trips")
async def post_trips(request: Request):
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"error": "bad_json"}, status_code=400)
    try:
        row = db.create_trip(body.get("name", ""))
    except ValueError as e:
        code = 422 if str(e) == "empty_name" else 409
        return JSONResponse({"error": str(e)}, status_code=code)
    return JSONResponse(row, status_code=201, headers={"Location": f"/trips/{row['id']}"})


@router.get("/trips/{trip_id}")
def get_trip(trip_id: str):
    row = db.get_trip(trip_id)
    if row is None:
        return JSONResponse({"error": "trip_not_found"}, status_code=404)
    return row


@router.patch("/trips/{trip_id}")
async def patch_trip(trip_id: str, request: Request):
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"error": "bad_json"}, status_code=400)
    try:
        row = db.update_trip(trip_id, name=body.get("name") if "name" in body else None)
    except KeyError:
        return JSONResponse({"error": "trip_not_found"}, status_code=404)
    except ValueError as e:
        code = 422 if str(e) == "empty_name" else 409
        return JSONResponse({"error": str(e)}, status_code=code)
    return row


@router.delete("/trips/{trip_id}")
def delete_trip(trip_id: str):
    try:
        db.delete_trip(trip_id)
    except KeyError:
        return JSONResponse({"error": "trip_not_found"}, status_code=404)
    return Response(status_code=204)
