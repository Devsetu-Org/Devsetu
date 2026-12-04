"""Profile routes."""

from __future__ import annotations

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

import db

router = APIRouter()


@router.get("/profile")
def get_profile():
    return db.get_profile()


@router.patch("/profile")
async def patch_profile(request: Request):
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"error": "bad"}, status_code=400)
    try:
        return db.update_profile(
            display_name=body.get("display_name") if "display_name" in body else None,
        )
    except ValueError:
        return JSONResponse({"error": "bad"}, status_code=422)
