"""City place catalog — opaque cursor paging on GET."""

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


@router.get("/cities/{city_id}/places")
def get_places(city_id: str, request: Request):
    try:
        items = db.list_places(city_id)
    except KeyError:
        return _err(404, "city_not_found", f"No city {city_id}")

    try:
        limit = int(request.query_params.get("limit", "20"))
    except ValueError:
        return _err(422, "bad_limit", "bad limit")
    if limit > 100:
        return _err(422, "limit_too_large", "limit too large")
    if limit < 1:
        return _err(422, "bad_limit", "bad limit")

    cur = request.query_params.get("cursor")
    if cur:
        try:
            last_ts, last_id = cur.split("|", 1)
        except ValueError:
            return _err(400, "cursor_invalid", "bad cursor")
        # Keep only places after that bookmark in newest-first order.
        items = [
            p
            for p in items
            if (p.get("created_at") or "", p["id"]) < (last_ts, last_id)
        ]

    page = items[:limit]
    out: dict = {"items": page}
    if len(items) > limit:
        last = page[-1]
        out["next_cursor"] = f"{last['created_at']}|{last['id']}"
    return out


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
