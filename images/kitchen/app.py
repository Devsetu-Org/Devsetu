"""QuickByte Kitchen — FastAPI lab workload."""

from __future__ import annotations

import os
import uuid
from typing import Any

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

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


@app.post("/pay")
async def pay(request: Request):
    payload = await _json_body(request)
    order_id = payload.get("order_id") or f"ORD-{uuid.uuid4().hex[:8].upper()}"
    amount = payload.get("amount")
    try:
        amount_n = float(amount) if amount is not None else 0.0
    except (TypeError, ValueError):
        amount_n = 0.0

    if amount_n < 0:
        return JSONResponse(
            status_code=400,
            content={"error": "invalid_amount", "version": APP_VERSION},
        )

    payment_id = f"PAY-{uuid.uuid4().hex[:8].upper()}"
    return {
        "payment_id": payment_id,
        "order_id": order_id,
        "status": "captured",
        "amount": amount_n,
        "version": APP_VERSION,
    }
