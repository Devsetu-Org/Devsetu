"""Trip routes — ETag on read; If-Match on write."""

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


def _if_match_ok(request: Request, current: str) -> JSONResponse | None:
    raw = request.headers.get("if-match")
    if raw is None or not str(raw).strip():
        return _err(428, "if_match_required", "If-Match header is required")
    got = str(raw).strip()
    if got != current and got != "*":
        return _err(412, "version_mismatch", "resource has changed")
    return None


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
        return _err(422 if str(e) == "empty_name" else 409, str(e), str(e))
    return JSONResponse(
        row,
        status_code=201,
        headers={"Location": f"/trips/{row['id']}", "ETag": db.etag(row["version"])},
    )


@router.get("/trips/{trip_id}")
def get_trip(trip_id: str):
    row = db.get_trip(trip_id)
    if row is None:
        return _err(404, "trip_not_found", f"No trip {trip_id}")
    return JSONResponse(row, headers={"ETag": db.etag(row["version"])})


@router.patch("/trips/{trip_id}")
async def patch_trip(trip_id: str, request: Request):
    bad = _require_json(request)
    if bad is not None:
        return bad
    try:
        body = await request.json()
    except Exception:
        return _err(400, "bad_json", "Body is not valid JSON")
    current = db.get_trip(trip_id)
    if current is None:
        return _err(404, "trip_not_found", f"No trip {trip_id}")
    gate = _if_match_ok(request, db.etag(current["version"]))
    if gate is not None:
        return gate
    try:
        row = db.update_trip(trip_id, name=body.get("name") if "name" in body else None)
    except KeyError:
        return _err(404, "trip_not_found", f"No trip {trip_id}")
    except ValueError as e:
        return _err(409 if str(e) == "duplicate_name" else 422, str(e), str(e))
    return JSONResponse(row, headers={"ETag": db.etag(row["version"])})


@router.delete("/trips/{trip_id}")
def delete_trip(trip_id: str, request: Request):
    current = db.get_trip(trip_id)
    if current is None:
        return _err(404, "trip_not_found", f"No trip {trip_id}")
    gate = _if_match_ok(request, db.etag(current["version"]))
    if gate is not None:
        return gate
    try:
        db.delete_trip(trip_id)
    except KeyError:
        return _err(404, "trip_not_found", f"No trip {trip_id}")
    return Response(status_code=204)
