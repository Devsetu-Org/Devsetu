#!/usr/bin/env python3
"""TravelBuddy server — start here. Add /v1 and /v2 in stops.py / trips.py."""

from __future__ import annotations

import os

import uvicorn
from fastapi import FastAPI

import profile
import stops
import trips

PORT = int(os.environ.get("TRAVELBUDDY_PORT", "8080"))

app = FastAPI()


@app.get("/health")
def health() -> dict:
    return {"ok": True}


app.include_router(trips.router)
app.include_router(stops.router)
app.include_router(profile.router)


def main() -> None:
    print(f"travelbuddy listening on 127.0.0.1:{PORT}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    main()
