"""Profile routes — wire these to helpers in db.py."""

from __future__ import annotations

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

import db

router = APIRouter()


@router.get("/profile")
def get_profile():
    return JSONResponse(db.get_profile(), status_code=200)


@router.patch("/profile")
async def patch_profile(request: Request):
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"error": "Body is not valid JSON"}, status_code=400)

    try:
        row = db.update_profile(display_name=body.get("display_name"))
    except ValueError:
        return JSONResponse(
            {"error": "display_name is present but empty or only whitespace"},
            status_code=422,
        )

    return JSONResponse(row, status_code=200)
