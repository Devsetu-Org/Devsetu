"""Stop routes — collection If-None-Match; If-Match on stop writes."""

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


def _err(status: int, code: str, detail: str, *, headers: dict | None = None) -> JSONResponse:
    return JSONResponse(
        {
            "type": f"about:blank#{code}",
            "title": code,
            "status": status,
            "detail": detail,
            "code": code,
        },
        status_code=status,
        headers=headers or None,
    )


def _if_match_ok(request: Request, current: str) -> JSONResponse | None:
    raw = request.headers.get("if-match")
    if raw is None or not str(raw).strip():
        return _err(428, "if_match_required", "If-Match header is required")
    got = str(raw).strip()
    if got != current and got != "*":
        return _err(412, "version_mismatch", "resource has changed")
    return None


@router.get("/trips/{trip_id}/stops")
def get_stops(trip_id: str, request: Request):
    trip = db.get_trip(trip_id)
    if trip is None:
        return _err(404, "trip_not_found", f"No trip {trip_id}")
    tag = db.etag(trip["version"])
    inm = request.headers.get("if-none-match")
    if inm is not None and str(inm).strip() == tag:
        return Response(status_code=304, headers={"ETag": tag})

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
    return JSONResponse(out, headers={"ETag": tag})


@router.post("/trips/{trip_id}/stops")
async def post_stops(trip_id: str, request: Request):
    bad = _require_json(request)
    if bad is not None:
        return bad
    try:
        body = await request.json()
    except Exception:
        return _err(400, "bad_json", "Body is not valid JSON")

    key = request.headers.get("idempotency-key")
    if not key:
        return _err(400, "idempotency_key_required", "Idempotency-Key required")
    store_key = f"{trip_id}:{key}"
    prev = db.idem_get(store_key)
    if prev:
        headers = {}
        if prev.get("location"):
            headers["Location"] = prev["location"]
        return JSONResponse(prev["body"], status_code=prev["status"], headers=headers)

    allowed, retry_after = db.rate_check("stops:create")
    if not allowed:
        return _err(
            429,
            "rate_limited",
            "too many stop creates; try again later",
            headers={"Retry-After": str(retry_after)},
        )

    if not db.idem_begin(store_key):
        if db.idem_inflight(store_key):
            return _err(409, "request_in_progress", "in progress")
        return _err(409, "idempotency_key_reused", "key reused")
    try:
        row = db.create_stop(trip_id, body.get("place", ""))
    except KeyError:
        db.idem_fail(store_key)
        return _err(404, "trip_not_found", f"No trip {trip_id}")
    except ValueError as e:
        db.idem_fail(store_key)
        return _err(422, str(e), str(e))
    loc = f"/stops/{row['id']}"
    db.idem_finish(store_key, 201, row, loc)
    return JSONResponse(
        row,
        status_code=201,
        headers={"Location": loc, "ETag": db.etag(row["version"])},
    )


@router.patch("/stops/{stop_id}")
async def patch_stop(stop_id: str, request: Request):
    bad = _require_json(request)
    if bad is not None:
        return bad
    try:
        body = await request.json()
    except Exception:
        return _err(400, "bad_json", "Body is not valid JSON")
    if "toggle_visited" in body:
        return _err(422, "toggle_not_supported", "send visited")
    current = db.get_stop(stop_id)
    if current is None:
        return _err(404, "stop_not_found", f"No stop {stop_id}")
    gate = _if_match_ok(request, db.etag(current["version"]))
    if gate is not None:
        return gate
    try:
        row = db.update_stop(
            stop_id,
            place=body.get("place") if "place" in body else None,
            visited=body.get("visited") if "visited" in body else None,
        )
    except KeyError:
        return _err(404, "stop_not_found", f"No stop {stop_id}")
    except ValueError as e:
        return _err(422, str(e), str(e))
    return JSONResponse(row, headers={"ETag": db.etag(row["version"])})


@router.delete("/stops/{stop_id}")
def delete_stop(stop_id: str, request: Request):
    current = db.get_stop(stop_id)
    if current is None:
        return _err(404, "stop_not_found", f"No stop {stop_id}")
    gate = _if_match_ok(request, db.etag(current["version"]))
    if gate is not None:
        return gate
    try:
        db.delete_stop(stop_id)
    except KeyError:
        return _err(404, "stop_not_found", f"No stop {stop_id}")
    return Response(status_code=204)
