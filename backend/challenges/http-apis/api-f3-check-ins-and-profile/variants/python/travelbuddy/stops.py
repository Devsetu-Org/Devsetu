"""Stop routes — wire these to helpers in db.py."""

from __future__ import annotations

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

router = APIRouter()


@router.get("/trips/{trip_id}/stops")
def get_stops(trip_id: str):
    return JSONResponse({"error": "not implemented"}, status_code=500)


@router.post("/trips/{trip_id}/stops")
async def post_stops(trip_id: str, request: Request):
    return JSONResponse({"error": "not implemented"}, status_code=500)


@router.delete("/stops/{stop_id}")
def delete_stop(stop_id: str):
    return JSONResponse({"error": "not implemented"}, status_code=500)
