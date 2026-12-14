"""Stop routes — unversioned + /v1 (when, deprecated) + /v2 (date_at)."""

from __future__ import annotations

from fastapi import APIRouter, Request, Response
from fastapi.responses import JSONResponse

import db
import when as when_mod

router = APIRouter()

SUNSET = "Sat, 01 Aug 2026 00:00:00 GMT"
MIGRATE = '</docs/migrate-to-v2>; rel="deprecation"'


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


def _etag_headers(etag: str) -> dict[str, str]:
    return {"ETag": etag, "Access-Control-Expose-Headers": "ETag"}


def _deprecation_headers() -> dict[str, str]:
    return {
        "Deprecation": "true",
        "Sunset": SUNSET,
        "Link": MIGRATE,
    }


def _project_v1(row: dict) -> dict:
    when_val = row.get("when")
    if when_val is None and row.get("date_at"):
        when_val = row["date_at"]
    return {
        "id": row["id"],
        "trip_id": row["trip_id"],
        "place": row["place"],
        "visited": row["visited"],
        "when": when_val,
        "created_at": row.get("created_at"),
        "version": row.get("version"),
    }


def _project_v2(row: dict) -> dict:
    return {
        "id": row["id"],
        "trip_id": row["trip_id"],
        "place": row["place"],
        "visited": row["visited"],
        "date_at": row.get("date_at"),
        "created_at": row.get("created_at"),
        "version": row.get("version"),
    }


def _page_stops(trip_id: str, request: Request, *, version: str) -> JSONResponse | dict:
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
    proj = _project_v2 if version == "v2" else _project_v1
    out: dict = {"items": [proj(t) for t in page]}
    if len(items) > limit:
        last = page[-1]
        out["next_cursor"] = f"{last['created_at']}|{last['id']}"
    return out


def _list_handler(trip_id: str, request: Request, *, version: str, deprecated: bool):
    try:
        etag = db.collection_etag(trip_id)
    except KeyError:
        return _err(404, "trip_not_found", f"No trip {trip_id}")
    headers = _etag_headers(etag)
    if deprecated:
        headers.update(_deprecation_headers())
    inm = request.headers.get("if-none-match")
    if inm and inm.strip() == etag:
        return Response(status_code=304, headers=headers)
    page = _page_stops(trip_id, request, version=version)
    if isinstance(page, JSONResponse):
        return page
    return JSONResponse(page, headers=headers)


async def _create_handler(trip_id: str, request: Request, *, version: str, deprecated: bool):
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
    store_key = f"{version}:{trip_id}:{key}"
    prev = db.idem_get(store_key)
    if prev:
        headers = dict(prev.get("headers") or {})
        if prev.get("location"):
            headers["Location"] = prev["location"]
        if deprecated:
            headers.update(_deprecation_headers())
        return JSONResponse(prev["body"], status_code=prev["status"], headers=headers)

    if not db.idem_begin(store_key):
        if db.idem_inflight(store_key):
            return _err(409, "request_in_progress", "in progress")
        return _err(409, "idempotency_key_reused", "key reused")

    raw_when = None
    date_at = None
    if version == "v2":
        date_at = body.get("date_at")
        if not date_at:
            db.idem_fail(store_key)
            return _err(422, "date_at_required", "date_at required")
        try:
            date_at = when_mod.parse_when(date_at)
        except ValueError:
            db.idem_fail(store_key)
            return _err(422, "date_at_invalid", "invalid date_at")
    else:
        raw_when = body.get("when")
        if not raw_when:
            db.idem_fail(store_key)
            return _err(422, "when_required", "when required")
        try:
            date_at = when_mod.parse_when(raw_when)
        except ValueError:
            db.idem_fail(store_key)
            return _err(422, "when_unparseable", "could not parse when")

    try:
        row = db.create_stop(trip_id, body.get("place", ""), when=raw_when, date_at=date_at)
    except KeyError:
        db.idem_fail(store_key)
        return _err(404, "trip_not_found", f"No trip {trip_id}")
    except ValueError as e:
        db.idem_fail(store_key)
        return _err(422, str(e), str(e))

    projected = _project_v2(row) if version == "v2" else _project_v1(row)
    loc = f"/{version}/stops/{row['id']}" if version in ("v1", "v2") else f"/stops/{row['id']}"
    headers = {**_etag_headers(db.etag_for(row)), "Location": loc}
    if deprecated:
        headers.update(_deprecation_headers())
    db.idem_finish(
        store_key,
        201,
        projected,
        loc,
        headers={"ETag": headers["ETag"], "Access-Control-Expose-Headers": "ETag"},
    )
    return JSONResponse(projected, status_code=201, headers=headers)


def _get_one(stop_id: str, *, version: str, deprecated: bool):
    row = db.get_stop(stop_id)
    if row is None:
        return _err(404, "stop_not_found", f"No stop {stop_id}")
    projected = _project_v2(row) if version == "v2" else _project_v1(row)
    headers = _etag_headers(db.etag_for(row))
    if deprecated:
        headers.update(_deprecation_headers())
    return JSONResponse(projected, headers=headers)


async def _patch_one(stop_id: str, request: Request, *, version: str, deprecated: bool):
    bad = _require_json(request)
    if bad is not None:
        return bad
    if_match = request.headers.get("if-match")
    if not if_match:
        return _err(428, "if_match_required", "If-Match required")
    current = db.get_stop(stop_id)
    if current is None:
        return _err(404, "stop_not_found", f"No stop {stop_id}")
    if if_match.strip() != db.etag_for(current):
        return _err(412, "precondition_failed", "ETag mismatch")
    try:
        body = await request.json()
    except Exception:
        return _err(400, "bad_json", "Body is not valid JSON")
    if "toggle_visited" in body:
        return _err(422, "toggle_not_supported", "send visited")
    when_val = body.get("when") if "when" in body and version != "v2" else None
    date_at = body.get("date_at") if "date_at" in body and version == "v2" else None
    if when_val is not None:
        try:
            date_at = when_mod.parse_when(when_val)
        except ValueError:
            return _err(422, "when_unparseable", "could not parse when")
    try:
        row = db.update_stop(
            stop_id,
            place=body.get("place") if "place" in body else None,
            visited=body.get("visited") if "visited" in body else None,
            when=when_val,
            date_at=date_at,
        )
    except KeyError:
        return _err(404, "stop_not_found", f"No stop {stop_id}")
    except ValueError as e:
        return _err(422, str(e), str(e))
    projected = _project_v2(row) if version == "v2" else _project_v1(row)
    headers = _etag_headers(db.etag_for(row))
    if deprecated:
        headers.update(_deprecation_headers())
    return JSONResponse(projected, headers=headers)


def _delete_one(stop_id: str, request: Request):
    if_match = request.headers.get("if-match")
    if not if_match:
        return _err(428, "if_match_required", "If-Match required")
    current = db.get_stop(stop_id)
    if current is None:
        return _err(404, "stop_not_found", f"No stop {stop_id}")
    if if_match.strip() != db.etag_for(current):
        return _err(412, "precondition_failed", "ETag mismatch")
    try:
        db.delete_stop(stop_id)
    except KeyError:
        return _err(404, "stop_not_found", f"No stop {stop_id}")
    return Response(status_code=204)


# --- unversioned (deprecated alias of v1) ---

@router.get("/trips/{trip_id}/stops")
def get_stops(trip_id: str, request: Request):
    return _list_handler(trip_id, request, version="v1", deprecated=True)


@router.post("/trips/{trip_id}/stops")
async def post_stops(trip_id: str, request: Request):
    return await _create_handler(trip_id, request, version="v1", deprecated=True)


@router.get("/stops/{stop_id}")
def get_stop(stop_id: str):
    return _get_one(stop_id, version="v1", deprecated=True)


@router.patch("/stops/{stop_id}")
async def patch_stop(stop_id: str, request: Request):
    return await _patch_one(stop_id, request, version="v1", deprecated=True)


@router.delete("/stops/{stop_id}")
def delete_stop(stop_id: str, request: Request):
    return _delete_one(stop_id, request)


# --- /v1 ---

@router.get("/v1/trips/{trip_id}/stops")
def get_stops_v1(trip_id: str, request: Request):
    return _list_handler(trip_id, request, version="v1", deprecated=True)


@router.post("/v1/trips/{trip_id}/stops")
async def post_stops_v1(trip_id: str, request: Request):
    return await _create_handler(trip_id, request, version="v1", deprecated=True)


@router.get("/v1/stops/{stop_id}")
def get_stop_v1(stop_id: str):
    return _get_one(stop_id, version="v1", deprecated=True)


@router.patch("/v1/stops/{stop_id}")
async def patch_stop_v1(stop_id: str, request: Request):
    return await _patch_one(stop_id, request, version="v1", deprecated=True)


@router.delete("/v1/stops/{stop_id}")
def delete_stop_v1(stop_id: str, request: Request):
    return _delete_one(stop_id, request)


# --- /v2 ---

@router.get("/v2/trips/{trip_id}/stops")
def get_stops_v2(trip_id: str, request: Request):
    return _list_handler(trip_id, request, version="v2", deprecated=False)


@router.post("/v2/trips/{trip_id}/stops")
async def post_stops_v2(trip_id: str, request: Request):
    return await _create_handler(trip_id, request, version="v2", deprecated=False)


@router.get("/v2/stops/{stop_id}")
def get_stop_v2(stop_id: str):
    return _get_one(stop_id, version="v2", deprecated=False)


@router.patch("/v2/stops/{stop_id}")
async def patch_stop_v2(stop_id: str, request: Request):
    return await _patch_one(stop_id, request, version="v2", deprecated=False)


@router.delete("/v2/stops/{stop_id}")
def delete_stop_v2(stop_id: str, request: Request):
    return _delete_one(stop_id, request)
