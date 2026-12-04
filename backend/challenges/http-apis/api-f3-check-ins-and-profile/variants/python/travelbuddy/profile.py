"""Profile routes — wire these to helpers in db.py."""

from __future__ import annotations

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

router = APIRouter()


@router.get("/profile")
def get_profile():
    return JSONResponse({"error": "not implemented"}, status_code=500)


@router.patch("/profile")
async def patch_profile(request: Request):
    return JSONResponse({"error": "not implemented"}, status_code=500)
