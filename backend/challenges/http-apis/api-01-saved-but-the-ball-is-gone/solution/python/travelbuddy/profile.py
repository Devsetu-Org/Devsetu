"""Profile routes — require JSON Content-Type on PATCH."""

from __future__ import annotations

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

import db

router = APIRouter()


def _require_json(request: Request) -> JSONResponse | None:
    ctype = (request.headers.get("content-type") or "").split(";")[0].strip().lower()
    if ctype != "application/json":
        return JSONResponse({"error": "unsupported_media_type"}, status_code=415)
    return None


@router.get("/profile")
def get_profile():
    return db.get_profile()


@router.patch("/profile")
async def patch_profile(request: Request):
    bad = _require_json(request)
    if bad is not None:
        return bad
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"error": "invalid_json"}, status_code=400)
    try:
        return db.update_profile(
            display_name=body.get("display_name") if "display_name" in body else None,
        )
    except ValueError as e:
        return JSONResponse({"error": str(e)}, status_code=422)
