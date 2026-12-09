"""QuickByte Order-svc — liveness zombie (tag 1.0).

Same HTTP surface as v1.2, but GET /health hangs on the first container
incarnation. An emptyDir marker at /var/run/zombie survives restart so the
next incarnation serves a healthy /health (kubelet liveness demo).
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
ZOMBIE_MARKER_DIR = os.environ.get("ZOMBIE_MARKER_DIR", "/var/run/zombie").strip() or "/var/run/zombie"
ZOMBIE_MARKER_FILE = os.path.join(ZOMBIE_MARKER_DIR, "container-started")
ZOMBIE_HANG_SECONDS = int(os.environ.get("ZOMBIE_HANG_SECONDS", "8"))

app = FastAPI()
logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
log = logging.getLogger("zombie-order-svc")

_zombie_hang_health = False


def _init_zombie() -> None:
    global _zombie_hang_health
    try:
        os.makedirs(ZOMBIE_MARKER_DIR, exist_ok=True)
    except OSError as exc:
        _zombie_hang_health = True
        log.error("cannot create marker dir %s: %s — /health will hang", ZOMBIE_MARKER_DIR, exc)
        return
    if os.path.exists(ZOMBIE_MARKER_FILE):
        _zombie_hang_health = False
        log.warning("marker present — /health healthy (post-restart)")
        return
    try:
        with open(ZOMBIE_MARKER_FILE, "w", encoding="utf-8") as fh:
            fh.write("started\n")
    except OSError as exc:
        _zombie_hang_health = True
        log.error("cannot write marker: %s — /health will hang", exc)
        return
    _zombie_hang_health = True
    log.warning(
        "first incarnation — GET /health will hang ~%ss until liveness restarts this container",
        ZOMBIE_HANG_SECONDS,
    )


_init_zombie()


async def _json_body(request: Request) -> dict[str, Any]:
    try:
        payload = await request.json()
    except Exception:
        return {}
    return payload if isinstance(payload, dict) else {}


@app.get("/health")
def health():
    if _zombie_hang_health:
        log.warning("/health hung (simulating deadlock)")
        time.sleep(ZOMBIE_HANG_SECONDS)
        return JSONResponse(
            status_code=503,
            content={"status": "zombie", "version": APP_VERSION},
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
