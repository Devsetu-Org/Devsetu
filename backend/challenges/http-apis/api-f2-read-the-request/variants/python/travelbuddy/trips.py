"""Trip routes — wire these to helpers in db.py."""

from __future__ import annotations

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

router = APIRouter()


@router.get("/trips")
def get_trips():
    return JSONResponse({"error": "not implemented"}, status_code=500)


@router.post("/trips")
async def post_trips(request: Request):
    return JSONResponse({"error": "not implemented"}, status_code=500)


@router.get("/trips/{trip_id}")
def get_trip(trip_id: str):
    return JSONResponse({"error": "not implemented"}, status_code=500)


@router.patch("/trips/{trip_id}")
async def patch_trip(trip_id: str, request: Request):
    return JSONResponse({"error": "not implemented"}, status_code=500)


@router.delete("/trips/{trip_id}")
def delete_trip(trip_id: str):
    return JSONResponse({"error": "not implemented"}, status_code=500)
