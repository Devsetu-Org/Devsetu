"""Trip routes — unversioned + /v1 (deprecated) + /v2."""

from __future__ import annotations

from fastapi import APIRouter, Request, Response
from fastapi.responses import JSONResponse

import db

router = APIRouter()

SUNSET = "Sat, 01 Aug 2026 00:00:00 GMT"
MIGRATE = '</docs/migrate-to-v2>; rel="deprecation"'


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


def _deprecation_headers() -> dict[str, str]:
    return {
        "Deprecation": "true",
        "Sunset": SUNSET,
        "Link": MIGRATE,
    }


def _strip_public(row: dict) -> dict:
    return {"id": row["id"], "name": row["name"], "version": row.get("version")}


def _get_trip(trip_id: str, *, deprecated: bool):
    row = db.get_trip(trip_id)
    if row is None:
        return _err(404, "trip_not_found", f"No trip {trip_id}")
    headers = _etag_headers(row)
    if deprecated:
        headers.update(_deprecation_headers())
    return JSONResponse(_strip_public(row), headers=headers)


async def _patch_trip(trip_id: str, request: Request, *, deprecated: bool):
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
    headers = _etag_headers(row)
    if deprecated:
        headers.update(_deprecation_headers())
    return JSONResponse(_strip_public(row), headers=headers)


@router.get("/trips")
def get_trips():
    return {"items": [_strip_public(t) for t in db.list_trips()]}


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
    headers = {**_etag_headers(row), "Location": f"/trips/{row['id']}"}
    headers.update(_deprecation_headers())
    return JSONResponse(_strip_public(row), status_code=201, headers=headers)


@router.get("/trips/{trip_id}")
def get_trip(trip_id: str):
    return _get_trip(trip_id, deprecated=True)


@router.patch("/trips/{trip_id}")
async def patch_trip(trip_id: str, request: Request):
    return await _patch_trip(trip_id, request, deprecated=True)


@router.delete("/trips/{trip_id}")
def delete_trip(trip_id: str):
    try:
        db.delete_trip(trip_id)
    except KeyError:
        return _err(404, "trip_not_found", f"No trip {trip_id}")
    return Response(status_code=204)


@router.get("/v1/trips")
def get_trips_v1():
    return JSONResponse(
        {"items": [_strip_public(t) for t in db.list_trips()]},
        headers=_deprecation_headers(),
    )


@router.get("/v1/trips/{trip_id}")
def get_trip_v1(trip_id: str):
    return _get_trip(trip_id, deprecated=True)


@router.patch("/v1/trips/{trip_id}")
async def patch_trip_v1(trip_id: str, request: Request):
    return await _patch_trip(trip_id, request, deprecated=True)


@router.get("/v2/trips")
def get_trips_v2():
    return {"items": [_strip_public(t) for t in db.list_trips()]}


@router.get("/v2/trips/{trip_id}")
def get_trip_v2(trip_id: str):
    return _get_trip(trip_id, deprecated=False)


@router.patch("/v2/trips/{trip_id}")
async def patch_trip_v2(trip_id: str, request: Request):
    return await _patch_trip(trip_id, request, deprecated=False)
