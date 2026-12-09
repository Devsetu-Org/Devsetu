"""QuickByte Notification Service — FastAPI lab workload."""

from __future__ import annotations

import os
import uuid
from typing import Any

from fastapi import FastAPI, Request

APP_VERSION = os.environ.get("APP_VERSION", "v1.0").strip() or "v1.0"

app = FastAPI()


async def _json_body(request: Request) -> dict[str, Any]:
    try:
        payload = await request.json()
    except Exception:
        return {}
    return payload if isinstance(payload, dict) else {}


@app.get("/health")
def health():
    return {"status": "ok", "version": APP_VERSION}


@app.post("/notify", status_code=202)
async def notify(request: Request):
    payload = await _json_body(request)
    channel = str(payload.get("channel") or "email").strip().lower() or "email"
    order_id = payload.get("order_id") or f"ORD-{uuid.uuid4().hex[:8].upper()}"
    message_id = f"MSG-{uuid.uuid4().hex[:8].upper()}"
    return {
        "message_id": message_id,
        "order_id": order_id,
        "channel": channel,
        "status": "queued",
        "version": APP_VERSION,
    }
