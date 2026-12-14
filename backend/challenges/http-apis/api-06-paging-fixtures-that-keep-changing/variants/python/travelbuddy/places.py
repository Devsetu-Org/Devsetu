"""City place catalog — offset paging planted; replace with cursors."""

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


# Starter: offset paging from the previous lab. Replace with cursor paging —
# see openapi.yaml / API Spec.

@router.get("/cities/{city_id}/places")
def get_places(city_id: str, request: Request):
    try:
        items = db.list_places(city_id)
    except KeyError:
        return _err(404, "city_not_found", f"No city {city_id}")

    try:
        page = int(request.query_params.get("page", "1"))
        limit = int(request.query_params.get("limit", "20"))
    except ValueError:
        return _err(422, "bad_query", "bad page/limit")
    if page < 1:
        return _err(422, "bad_page", "page must be >= 1")
    if limit > 100:
        return _err(422, "limit_too_large", "limit too large")
    if limit < 1:
        return _err(422, "bad_limit", "bad limit")

    start = (page - 1) * limit
    slice_ = items[start : start + limit]
    return {"items": slice_, "page": page, "limit": limit}


@router.post("/cities/{city_id}/places")
async def post_places(city_id: str, request: Request):
    bad = _require_json(request)
    if bad is not None:
        return bad
    try:
        body = await request.json()
    except Exception:
        return _err(400, "bad_json", "Body is not valid JSON")
    try:
        row = db.create_place(city_id, body.get("name", ""))
    except KeyError:
        return _err(404, "city_not_found", f"No city {city_id}")
    except ValueError as e:
        return _err(422, str(e), str(e))
    return JSONResponse(row, status_code=201, headers={"Location": f"/places/{row['id']}"})


@router.delete("/places/{place_id}")
def delete_place(place_id: str):
    try:
        db.delete_place(place_id)
    except KeyError:
        return _err(404, "place_not_found", f"No place {place_id}")
    return Response(status_code=204)
