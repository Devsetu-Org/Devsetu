"""Trip routes — honest contract, ad-hoc errors (fix in api-03)."""

from __future__ import annotations

from fastapi import APIRouter, Request, Response
from fastapi.responses import JSONResponse, PlainTextResponse

import db

router = APIRouter()


@router.get("/trips")
def get_trips():
    return {"items": db.list_trips()}


@router.post("/trips")
async def post_trips(request: Request):
    ctype = (request.headers.get("content-type") or "").split(";")[0].strip().lower()
    if ctype and ctype != "application/json":
        return JSONResponse({"error": "bad"}, status_code=415)
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"error": "bad"}, status_code=400)
    try:
        row = db.create_trip(body.get("name", ""))
    except ValueError as e:
        # Fault: vague error shape
        return JSONResponse({"error": "bad"}, status_code=422 if str(e) == "empty_name" else 409)
    return JSONResponse(row, status_code=201, headers={"Location": f"/trips/{row['id']}"})


@router.get("/trips/{trip_id}")
def get_trip(trip_id: str):
    row = db.get_trip(trip_id)
    if row is None:
        # Fault: plain-text 404 — frontend cannot parse a stable code
        return PlainTextResponse("not found", status_code=404)
    return row


@router.patch("/trips/{trip_id}")
async def patch_trip(trip_id: str, request: Request):
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"error": "bad"}, status_code=400)
    try:
        row = db.update_trip(trip_id, name=body.get("name") if "name" in body else None)
    except KeyError:
        return JSONResponse({"error": "missing"}, status_code=404)
    except ValueError as e:
        return JSONResponse({"error": "bad"}, status_code=422 if str(e) == "empty_name" else 409)
    return row


@router.delete("/trips/{trip_id}")
def delete_trip(trip_id: str):
    try:
        db.delete_trip(trip_id)
    except KeyError:
        return JSONResponse({"error": "missing"}, status_code=404)
    return Response(status_code=204)
