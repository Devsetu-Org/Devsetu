#!/usr/bin/env python3
"""TravelBuddy server — start here."""

from __future__ import annotations

import os

import uvicorn
from fastapi import FastAPI, Response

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


# Broken CORS "fix"
@app.options("/{full_path:path}")
def options_any(full_path: str):
    return Response(
        status_code=204,
        headers={
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Credentials": "true",
            "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type",
        },
    )


def main() -> None:
    print(f"travelbuddy listening on 127.0.0.1:{PORT}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    main()
