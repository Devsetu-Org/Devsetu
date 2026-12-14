"""Stop routes — implement safe retries on create / patch / delete."""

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


@router.get("/trips/{trip_id}/stops")
def get_stops(trip_id: str, request: Request):
    """Cursor paging from the previous lab — already working."""
    try:
        items = db.list_stops(trip_id)
    except KeyError:
        return _err(404, "trip_not_found", f"No trip {trip_id}")
    v = request.query_params.get("visited")
    if v is not None:
        if v not in ("true", "false"):
            return _err(422, "bad_visited", "visited must be true or false")
        want = v == "true"
        items = [t for t in items if t.get("visited") is want]
    date_before = request.query_params.get("date_before")
    if date_before is not None:
        items = [t for t in items if (t.get("created_at") or "") < date_before]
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
            ca, cid = cur.split("|", 1)
        except ValueError:
            return _err(400, "cursor_invalid", "bad cursor")
        items = [t for t in items if (t.get("created_at") or "", t["id"]) < (ca, cid)]
    page = items[:limit]
    out: dict = {"items": page}
    if len(items) > limit:
        last = page[-1]
        out["next_cursor"] = f"{last['created_at']}|{last['id']}"
    return out


# TODO: Idempotency-Key on create — see openapi.yaml / API Spec.

@router.post("/trips/{trip_id}/stops")
async def post_stops(trip_id: str, request: Request):
    bad = _require_json(request)
    if bad is not None:
        return bad
    try:
        body = await request.json()
    except Exception:
        return _err(400, "bad_json", "Body is not valid JSON")
    # Starter: always inserts. Require Idempotency-Key and replay same key+body.
    try:
        row = db.create_stop(trip_id, body.get("place", ""))
    except KeyError:
        return _err(404, "trip_not_found", f"No trip {trip_id}")
    except ValueError as e:
        return _err(422, str(e), str(e))
    return JSONResponse(row, status_code=201, headers={"Location": f"/stops/{row['id']}"})


# TODO: set-state visited only — reject toggle_visited.

@router.patch("/stops/{stop_id}")
async def patch_stop(stop_id: str, request: Request):
    bad = _require_json(request)
    if bad is not None:
        return bad
    try:
        body = await request.json()
    except Exception:
        return _err(400, "bad_json", "Body is not valid JSON")
    try:
        if "toggle_visited" in body:
            row = db.update_stop(stop_id, toggle_visited=True)
        else:
            row = db.update_stop(
                stop_id,
                place=body.get("place") if "place" in body else None,
                visited=body.get("visited") if "visited" in body else None,
            )
    except KeyError:
        return _err(404, "stop_not_found", f"No stop {stop_id}")
    except ValueError as e:
        return _err(422, str(e), str(e))
    return row


# TODO: second DELETE when already gone → 404, never crash.

@router.delete("/stops/{stop_id}")
def delete_stop(stop_id: str):
    try:
        db.delete_stop(stop_id)
    except KeyError:
        raise RuntimeError("stop already gone")
    return Response(status_code=204)
