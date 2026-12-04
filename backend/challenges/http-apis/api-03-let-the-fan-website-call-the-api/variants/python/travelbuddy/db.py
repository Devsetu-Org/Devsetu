"""In-memory data — trips, stops, and profile."""

from __future__ import annotations

import re
from copy import deepcopy
from typing import Any
from uuid import uuid4

_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

_trips: dict[str, dict[str, Any]] = {
    "trip_goa": {"id": "trip_goa", "name": "Goa week"},
    "trip_himalaya": {"id": "trip_himalaya", "name": "Himalaya trek"},
}

_stops: dict[str, dict[str, Any]] = {
    "stop_goa_1201": {
        "id": "stop_goa_1201",
        "trip_id": "trip_goa",
        "date": "2026-11-30",
        "place": "Panaji",
    },
}

_profile: dict[str, Any] = {"display_name": "Traveler"}

_fail_next_create = False


def _new_id(prefix: str) -> str:
    return f"{prefix}_{uuid4().hex[:8]}"


def list_trips() -> list[dict[str, Any]]:
    return [deepcopy(v) for v in _trips.values()]


def get_trip(trip_id: str) -> dict[str, Any] | None:
    row = _trips.get(trip_id)
    return deepcopy(row) if row else None


def create_trip(name: str) -> dict[str, Any]:
    name = (name or "").strip()
    if not name:
        raise ValueError("empty_name")
    for row in _trips.values():
        if row["name"] == name:
            raise ValueError("duplicate_name")
    trip_id = _new_id("trip")
    row = {"id": trip_id, "name": name}
    _trips[trip_id] = row
    return deepcopy(row)


def update_trip(trip_id: str, *, name: str | None = None) -> dict[str, Any]:
    row = _trips.get(trip_id)
    if row is None:
        raise KeyError("trip_not_found")
    if name is not None:
        name = name.strip()
        if not name:
            raise ValueError("empty_name")
        for other_id, other in _trips.items():
            if other_id != trip_id and other["name"] == name:
                raise ValueError("duplicate_name")
        row["name"] = name
    return deepcopy(row)


def delete_trip(trip_id: str) -> None:
    if trip_id not in _trips:
        raise KeyError("trip_not_found")
    del _trips[trip_id]
    gone = [sid for sid, s in _stops.items() if s["trip_id"] == trip_id]
    for sid in gone:
        del _stops[sid]


def list_stops(trip_id: str) -> list[dict[str, Any]]:
    if trip_id not in _trips:
        raise KeyError("trip_not_found")
    return [deepcopy(s) for s in _stops.values() if s["trip_id"] == trip_id]


def arm_fail_next_create() -> None:
    global _fail_next_create
    _fail_next_create = True


def create_stop(trip_id: str, date: str, place: str) -> dict[str, Any]:
    global _fail_next_create
    if trip_id not in _trips:
        raise KeyError("trip_not_found")
    date = (date or "").strip()
    place = (place or "").strip()
    if not date:
        raise ValueError("empty_date")
    if not place:
        raise ValueError("empty_place")
    if len(date) > 200:
        raise ValueError("date_too_long")
    if not _DATE_RE.match(date):
        raise ValueError("invalid_date")
    for row in _stops.values():
        if row["trip_id"] == trip_id and row["date"] == date:
            raise ValueError("duplicate_date")
    if _fail_next_create:
        _fail_next_create = False
        raise RuntimeError("store_write_failed")
    stop_id = _new_id("stop")
    row = {"id": stop_id, "trip_id": trip_id, "date": date, "place": place}
    _stops[stop_id] = row
    return deepcopy(row)


def delete_stop(stop_id: str) -> None:
    if stop_id not in _stops:
        raise KeyError("stop_not_found")
    del _stops[stop_id]


def get_profile() -> dict[str, Any]:
    return deepcopy(_profile)


def update_profile(*, display_name: str | None = None) -> dict[str, Any]:
    if display_name is not None:
        display_name = display_name.strip()
        if not display_name:
            raise ValueError("empty_display_name")
        _profile["display_name"] = display_name
    return deepcopy(_profile)
