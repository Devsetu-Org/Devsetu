#!/usr/bin/env python3
"""TravelBuddy — REST stays; add a toy GraphQL query for trip + stops."""

from __future__ import annotations

import os

import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

import store

PORT = int(os.environ.get("TRAVELBUDDY_PORT", "8080"))
app = FastAPI()


@app.get("/health")
def health() -> dict:
    return {"ok": True}


@app.get("/trips")
def get_trips():
    return {"items": store.list_trips()}


@app.get("/trips/{trip_id}")
def get_trip(trip_id: str):
    row = store.get_trip(trip_id)
    if row is None:
        return JSONResponse(
            {
                "type": "about:blank#trip_not_found",
                "title": "trip_not_found",
                "status": 404,
                "detail": f"No trip {trip_id}",
                "code": "trip_not_found",
            },
            status_code=404,
            media_type="application/problem+json",
        )
    return row


@app.get("/trips/{trip_id}/stops")
def get_stops(trip_id: str):
    if store.get_trip(trip_id) is None:
        return JSONResponse(
            {
                "type": "about:blank#trip_not_found",
                "title": "trip_not_found",
                "status": 404,
                "detail": f"No trip {trip_id}",
                "code": "trip_not_found",
            },
            status_code=404,
            media_type="application/problem+json",
        )
    return {"items": store.list_stops(trip_id)}


@app.post("/graphql")
async def graphql(request: Request):
    # TODO: parse the GraphQL query and resolve trip(id) { name stops { place date } }
    _ = await request.json()
    return {"data": {}}


def main() -> None:
    print(f"travelbuddy listening on 127.0.0.1:{PORT}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    main()
