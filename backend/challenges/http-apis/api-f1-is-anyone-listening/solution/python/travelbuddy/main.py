#!/usr/bin/env python3
"""TravelBuddy server — process that listens for the frontend."""

from __future__ import annotations

import os

import uvicorn
from fastapi import FastAPI

PORT = int(os.environ.get("TRAVELBUDDY_PORT", "8080"))

app = FastAPI()


@app.get("/health")
def health() -> dict:
    return {"ok": True}


def main() -> None:
    print(f"travelbuddy listening on 127.0.0.1:{PORT}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    main()
