"""Stop routes — paging, idempotent create, and ETags already work.

FAULT: only unversioned routes with free-text `when`. Add /v1 and /v2
(see openapi.yaml). Keep these behaviours under both versions.
"""

from __future__ import annotations

from fastapi import APIRouter, Request, Response
from fastapi.responses import JSONResponse

import db
import when as when_mod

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


def _etag_headers(etag: str) -> dict[str, str]:
    return {"ETag": etag, "Access-Control-Expose-Headers": "ETag"}


def _project_v1(row: dict) -> dict:
    """Unversioned / v1 shape: free-text `when`, no date_at."""
    out = {
        "id": row["id"],
        "trip_id": row["trip_id"],
        "place": row["place"],
        "visited": row["visited"],
        "when": row.get("when"),
        "created_at": row.get("created_at"),
        "version": row.get("version"),
    }
    return out


def _page_stops(trip_id: str, request: Request) -> JSONResponse | dict:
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
    out: dict = {"items": [_project_v1(t) for t in page]}
    if len(items) > limit:
        last = page[-1]
        out["next_cursor"] = f"{last['created_at']}|{last['id']}"
    return out


@router.get("/trips/{trip_id}/stops")
def get_stops(trip_id: str, request: Request):
    try:
        etag = db.collection_etag(trip_id)
    except KeyError:
        return _err(404, "trip_not_found", f"No trip {trip_id}")
    inm = request.headers.get("if-none-match")
    if inm and inm.strip() == etag:
        return Response(status_code=304, headers=_etag_headers(etag))
    page = _page_stops(trip_id, request)
    if isinstance(page, JSONResponse):
        return page
    return JSONResponse(page, headers=_etag_headers(etag))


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
        headers = dict(prev.get("headers") or {})
        if prev.get("location"):
            headers["Location"] = prev["location"]
        return JSONResponse(prev["body"], status_code=prev["status"], headers=headers)

    if not db.idem_begin(store_key):
        if db.idem_inflight(store_key):
            return _err(409, "request_in_progress", "in progress")
        return _err(409, "idempotency_key_reused", "key reused")

    raw_when = body.get("when")
    try:
        date_at = when_mod.parse_when(raw_when) if raw_when else None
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

    projected = _project_v1(row)
    loc = f"/stops/{row['id']}"
    headers = {**_etag_headers(db.etag_for(row)), "Location": loc}
    db.idem_finish(
        store_key,
        201,
        projected,
        loc,
        headers={"ETag": headers["ETag"], "Access-Control-Expose-Headers": "ETag"},
    )
    return JSONResponse(projected, status_code=201, headers=headers)


@router.get("/stops/{stop_id}")
def get_stop(stop_id: str):
    row = db.get_stop(stop_id)
    if row is None:
        return _err(404, "stop_not_found", f"No stop {stop_id}")
    return JSONResponse(_project_v1(row), headers=_etag_headers(db.etag_for(row)))


@router.patch("/stops/{stop_id}")
async def patch_stop(stop_id: str, request: Request):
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
    try:
        row = db.update_stop(
            stop_id,
            place=body.get("place") if "place" in body else None,
            visited=body.get("visited") if "visited" in body else None,
            when=body.get("when") if "when" in body else None,
        )
    except KeyError:
        return _err(404, "stop_not_found", f"No stop {stop_id}")
    except ValueError as e:
        return _err(422, str(e), str(e))
    return JSONResponse(_project_v1(row), headers=_etag_headers(db.etag_for(row)))


@router.delete("/stops/{stop_id}")
def delete_stop(stop_id: str, request: Request):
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


# TODO: mount /v1 (deprecated when) and /v2 (date_at) — same store, see API Spec.
