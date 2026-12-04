"""Stop routes — ad-hoc error bodies (fix in api-03)."""

from __future__ import annotations

from fastapi import APIRouter, Request, Response
from fastapi.responses import JSONResponse

import db

router = APIRouter()


@router.get("/trips/{trip_id}/stops")
def get_stops(trip_id: str):
    try:
        return {"items": db.list_stops(trip_id)}
    except KeyError:
        return JSONResponse({"error": "missing"}, status_code=404)


@router.post("/trips/{trip_id}/stops")
async def post_stops(trip_id: str, request: Request):
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"error": "bad"}, status_code=400)
    try:
        row = db.create_stop(trip_id, body.get("date", ""), body.get("place", ""))
    except KeyError:
        return JSONResponse({"error": "missing"}, status_code=404)
    except ValueError as e:
        # Fault: vague {"error":"bad"} instead of Problem Details
        code = 409 if str(e) == "duplicate_date" else 422
        return JSONResponse({"error": "bad"}, status_code=code)
    return JSONResponse(row, status_code=201, headers={"Location": f"/stops/{row['id']}"})


@router.delete("/stops/{stop_id}")
def delete_stop(stop_id: str):
    try:
        db.delete_stop(stop_id)
    except KeyError:
        return JSONResponse({"error": "missing"}, status_code=404)
    return Response(status_code=204)
