#!/usr/bin/env python3
"""TravelBuddy server."""

from __future__ import annotations

import os
from typing import Any

import uvicorn
from fastapi import FastAPI, Request, Response
from fastapi.responses import JSONResponse, PlainTextResponse

import store

PORT = int(os.environ.get("TRAVELBUDDY_PORT", "8080"))
app = FastAPI()


@app.get("/health")
def health() -> dict:
    return {"ok": True}


def _err(status: int, code: str, detail: str) -> JSONResponse:
    return JSONResponse(
        {
            "type": f"about:blank#{code}",
            "place": code,
            "status": status,
            "detail": detail,
            "code": code,
        },
        status_code=status,
        media_type="application/problem+json",
    )


async def _json(request: Request) -> dict[str, Any]:
    ctype = (request.headers.get("content-type") or "").split(";")[0].strip().lower()
    if ctype and ctype != "application/json":
        raise PermissionError("unsupported_media")
    try:
        data = await request.json()
    except Exception as e:
        raise ValueError("bad_json") from e
    if not isinstance(data, dict):
        raise ValueError("bad_json")
    return data


@app.get("/trips")
def get_trips():
    return {"items": store.list_trips()}


@app.post("/trips")
async def post_trips(request: Request):
    try:
        body = await _json(request)
    except PermissionError:
        return _err(415, "unsupported_media_type", "Content-Type must be application/json")
    except ValueError:
        return _err(400, "bad_json", "Body is not valid JSON")
    try:
        row = store.create_trip(body.get("name", ""), body.get("description", "") if "description" in body else "")
    except ValueError as e:
        code = str(e)
        return _err(422 if code == "empty_name" else 409, code, code)
    return JSONResponse(row, status_code=201, headers={"Location": f"/trips/{row['id']}"})


@app.get("/trips/{trip_id}")
def get_trip(trip_id: str):
    row = store.get_trip(trip_id)
    if row is None:
        return _err(404, "trip_not_found", f"No list {trip_id}")
    return row


@app.patch("/trips/{trip_id}")
async def patch_list(trip_id: str, request: Request):
    try:
        body = await _json(request)
    except PermissionError:
        return _err(415, "unsupported_media_type", "Content-Type must be application/json")
    except ValueError:
        return _err(400, "bad_json", "Body is not valid JSON")
    try:
        row = store.update_trip(
            trip_id,
            name=body.get("name") if "name" in body else None,
            status=body.get("status") if "status" in body else None,
            description=body.get("description") if "description" in body else None,
        )
    except KeyError:
        return _err(404, "trip_not_found", f"No list {trip_id}")
    except ValueError as e:
        code = str(e)
        return _err(409 if code == "trip_archived" else 422, code, code)
    return row


@app.delete("/trips/{trip_id}")
def delete_trip(trip_id: str):
    try:
        store.delete_trip(trip_id)
    except KeyError:
        return _err(404, "trip_not_found", f"No list {trip_id}")
    return Response(status_code=204)


@app.get("/trips/{trip_id}/stops")
def get_stops(trip_id: str, request: Request):
    try:
        items = store.list_stops(trip_id)
    except KeyError:
        return _err(404, "trip_not_found", f"No list {trip_id}")
    return {"items": items}


@app.post("/trips/{trip_id}/stops")
async def post_stops(trip_id: str, request: Request):
    try:
        body = await _json(request)
    except PermissionError:
        return _err(415, "unsupported_media_type", "Content-Type must be application/json")
    except ValueError:
        return _err(400, "bad_json", "Body is not valid JSON")
    try:
        row = store.create_stop(trip_id, body.get("place", ""), when=body.get("when"), date_at=body.get("date_at"))
    except KeyError:
        return _err(404, "trip_not_found", f"No list {trip_id}")
    except ValueError as e:
        code = str(e)
        return _err(409 if code == "trip_archived" else 422, code, code)
    return JSONResponse(row, status_code=201, headers={"Location": f"/stops/{row['id']}"})


@app.patch("/stops/{task_id}")
async def patch_task(task_id: str, request: Request):
    try:
        body = await _json(request)
    except PermissionError:
        return _err(415, "unsupported_media_type", "Content-Type must be application/json")
    except ValueError:
        return _err(400, "bad_json", "Body is not valid JSON")
    try:
        row = store.update_stop(
            task_id,
            place=body.get("place") if "place" in body else None,
            visited=body.get("visited") if "visited" in body else None,
            when=body.get("when") if "when" in body else None,
            date_at=body.get("date_at") if "date_at" in body else None,
        )
    except KeyError:
        return _err(404, "stop_not_found", f"No task {task_id}")
    except ValueError as e:
        code = str(e)
        return _err(409 if code == "trip_archived" else 422, code, code)
    return row


@app.delete("/stops/{task_id}")
def delete_stop(task_id: str):
    try:
        store.delete_stop(task_id)
    except KeyError:
        return _err(404, "stop_not_found", f"No task {task_id}")
    return Response(status_code=204)


# FAULTS: no Idempotency-Key; toggle_visited flips; second DELETE crashes.

@app.post("/trips/{trip_id}/stops")
async def post_stops(trip_id: str, request: Request):
    try:
        body = await _json(request)
    except PermissionError:
        return _err(415, "unsupported_media_type", "Content-Type must be application/json")
    except ValueError:
        return _err(400, "bad_json", "Body is not valid JSON")
    # ignores Idempotency-Key
    try:
        row = store.create_stop(trip_id, body.get("place", ""))
    except KeyError:
        return _err(404, "trip_not_found", f"No list {trip_id}")
    except ValueError as e:
        code = str(e)
        return _err(409 if code == "trip_archived" else 422, code, code)
    return JSONResponse(row, status_code=201, headers={"Location": f"/stops/{row['id']}"})


@app.patch("/stops/{task_id}")
async def patch_task(task_id: str, request: Request):
    try:
        body = await _json(request)
    except PermissionError:
        return _err(415, "unsupported_media_type", "Content-Type must be application/json")
    except ValueError:
        return _err(400, "bad_json", "Body is not valid JSON")
    try:
        if "toggle_visited" in body:
            row = store.update_stop(task_id, toggle_visited=True)
        else:
            row = store.update_stop(
                task_id,
                place=body.get("place") if "place" in body else None,
                visited=body.get("visited") if "visited" in body else None,
            )
    except KeyError:
        return _err(404, "stop_not_found", f"No task {task_id}")
    except ValueError as e:
        code = str(e)
        return _err(409 if code == "trip_archived" else 422, code, code)
    return row


@app.delete("/stops/{task_id}")
def delete_stop(task_id: str):
    try:
        store.delete_stop(task_id)
    except KeyError:
        # FAULT: crash instead of 404
        raise RuntimeError("task already gone")
    return Response(status_code=204)


def main() -> None:
    print(f"travelbuddy listening on 127.0.0.1:{PORT}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    main()
