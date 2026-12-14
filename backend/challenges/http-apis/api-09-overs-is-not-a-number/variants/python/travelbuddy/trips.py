"""Trip routes — ETags already working (prior lab)."""

from __future__ import annotations

from fastapi import APIRouter, Request, Response
from fastapi.responses import JSONResponse

import db

router = APIRouter()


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


def _require_json(request: Request) -> JSONResponse | None:
    ctype = (request.headers.get("content-type") or "").split(";")[0].strip().lower()
    if ctype != "application/json":
        return JSONResponse({"error": "unsupported_media_type"}, status_code=415)
    return None


def _etag_headers(row: dict) -> dict[str, str]:
    return {
        "ETag": db.etag_for(row),
        "Access-Control-Expose-Headers": "ETag",
    }


@router.get("/trips")
def get_trips():
    return {"items": db.list_trips()}


@router.post("/trips")
async def post_trips(request: Request):
    bad = _require_json(request)
    if bad is not None:
        return bad
    try:
        body = await request.json()
    except Exception:
        return _err(400, "bad_json", "Body is not valid JSON")
    try:
        row = db.create_trip(body.get("name", ""))
    except ValueError as e:
        return _err(422, str(e), str(e))
    return JSONResponse(
        row,
        status_code=201,
        headers={**_etag_headers(row), "Location": f"/trips/{row['id']}"},
    )


@router.get("/trips/{trip_id}")
def get_trip(trip_id: str):
    row = db.get_trip(trip_id)
    if row is None:
        return _err(404, "trip_not_found", f"No trip {trip_id}")
    return JSONResponse(row, headers=_etag_headers(row))


@router.patch("/trips/{trip_id}")
async def patch_trip(trip_id: str, request: Request):
    bad = _require_json(request)
    if bad is not None:
        return bad
    if_match = request.headers.get("if-match")
    if not if_match:
        return _err(428, "if_match_required", "If-Match required")
    current = db.get_trip(trip_id)
    if current is None:
        return _err(404, "trip_not_found", f"No trip {trip_id}")
    if if_match.strip() != db.etag_for(current):
        return _err(412, "precondition_failed", "ETag mismatch")
    try:
        body = await request.json()
    except Exception:
        return _err(400, "bad_json", "Body is not valid JSON")
    try:
        row = db.update_trip(trip_id, name=body.get("name") if "name" in body else None)
    except KeyError:
        return _err(404, "trip_not_found", f"No trip {trip_id}")
    except ValueError as e:
        return _err(422, str(e), str(e))
    return JSONResponse(row, headers=_etag_headers(row))


@router.delete("/trips/{trip_id}")
def delete_trip(trip_id: str):
    try:
        db.delete_trip(trip_id)
    except KeyError:
        return _err(404, "trip_not_found", f"No trip {trip_id}")
    return Response(status_code=204)
