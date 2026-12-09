"""QuickByte Order-svc — slow boot (tag 1.0) for startup-probe labs.

Listens immediately, but GET /health returns 503 until BOOT_DELAY_SECONDS
(default 25) have elapsed. Aggressive liveness without a startup probe →
CrashLoopBackOff; with a startup probe, warmup is allowed to finish.
"""

from __future__ import annotations

import logging
import os
import time
import uuid
from typing import Any

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

APP_VERSION = os.environ.get("APP_VERSION", "1.0").strip() or "1.0"
BOOT_DELAY_SECONDS = max(0, int(os.environ.get("BOOT_DELAY_SECONDS", "25")))
_STARTED_AT = time.monotonic()

app = FastAPI()
logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
log = logging.getLogger("slow-dispatch")
log.warning(
    "slow-dispatch: /health returns 503 for first %ss (startup-probe lab)",
    BOOT_DELAY_SECONDS,
)


def _still_warming() -> bool:
    return (time.monotonic() - _STARTED_AT) < BOOT_DELAY_SECONDS


async def _json_body(request: Request) -> dict[str, Any]:
    try:
        payload = await request.json()
    except Exception:
        return {}
    return payload if isinstance(payload, dict) else {}


@app.get("/health")
def health():
    if _still_warming():
        return JSONResponse(
            status_code=503,
            content={"status": "starting", "version": APP_VERSION},
        )
    return {"status": "ok", "version": APP_VERSION}


@app.post("/orders")
async def create_order(request: Request):
    payload = await _json_body(request)
    order_id = f"ORD-{uuid.uuid4().hex[:8].upper()}"
    return JSONResponse(
        status_code=201,
        content={
            "order_id": order_id,
            "status": "created",
            "customer_id": payload.get("customer_id"),
            "items": payload.get("items") or [],
            "total": payload.get("total"),
            "version": APP_VERSION,
        },
    )
