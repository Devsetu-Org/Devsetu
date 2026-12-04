"""In-memory trips — helpers for the trip routes."""

from __future__ import annotations

from copy import deepcopy
from typing import Any
from uuid import uuid4

_trips: dict[str, dict[str, Any]] = {
    "trip_goa": {"id": "trip_goa", "name": "Goa week"},
    "trip_himalaya": {"id": "trip_himalaya", "name": "Himalaya trek"},
}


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


_stops: dict[str, dict[str, Any]] = {}
_profile: dict[str, Any] = {"display_name": "Traveler"}


def list_stops(trip_id: str) -> list[dict[str, Any]]:
    if trip_id not in _trips:
        raise KeyError("trip_not_found")
    return [deepcopy(s) for s in _stops.values() if s["trip_id"] == trip_id]


def create_stop(trip_id: str, date: str, place: str) -> dict[str, Any]:
    if trip_id not in _trips:
        raise KeyError("trip_not_found")
    date = (date or "").strip()
    place = (place or "").strip()
    if not date:
        raise ValueError("empty_date")
    if not place:
        raise ValueError("empty_place")
    for s in _stops.values():
        if s["trip_id"] == trip_id and s["date"] == date:
            raise ValueError("duplicate_date")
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
