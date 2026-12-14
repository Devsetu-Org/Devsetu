"""In-memory data — trips, stops, and profile."""

from __future__ import annotations

from copy import deepcopy
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

_trips: dict[str, dict[str, Any]] = {
    "trip_goa": {"id": "trip_goa", "name": "Goa week", "version": 1},
    "trip_timeline": {"id": "trip_timeline", "name": "Trip timeline", "version": 1},
}

_stops: dict[str, dict[str, Any]] = {
    "stop_goa_panaji": {
        "id": "stop_goa_panaji",
        "trip_id": "trip_goa",
        "place": "Panaji",
        "visited": False,
        "when": None,
        "date_at": None,
        "created_at": "2026-03-01T09:00:00+00:00",
        "version": 1,
    },
}
for i in range(1, 46):
    sid = f"stop_tl_{i:02d}"
    _stops[sid] = {
        "id": sid,
        "trip_id": "trip_timeline",
        "place": f"Stop {i:02d}",
        "visited": i % 7 == 0,
        "when": None,
        "date_at": None,
        "created_at": f"2026-03-01T10:{i:02d}:00+00:00",
        "version": 1,
    }

_profile: dict[str, Any] = {"display_name": "Traveler"}

_idem: dict[str, dict[str, Any]] = {}
_idem_inflight: set[str] = set()


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _new_id(prefix: str) -> str:
    return f"{prefix}_{uuid4().hex[:8]}"


def _bump_trip(trip_id: str) -> None:
    trip = _trips.get(trip_id)
    if trip is not None:
        trip["version"] = int(trip.get("version") or 1) + 1


def etag_for(row: dict[str, Any]) -> str:
    return f'"{row.get("version", 1)}"'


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
    row = {"id": trip_id, "name": name, "version": 1}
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
    row["version"] = int(row.get("version") or 1) + 1
    return deepcopy(row)


def delete_trip(trip_id: str) -> None:
    if trip_id not in _trips:
        raise KeyError("trip_not_found")
    del _trips[trip_id]
    gone = [sid for sid, s in _stops.items() if s["trip_id"] == trip_id]
    for sid in gone:
        del _stops[sid]


def list_stops(trip_id: str) -> list[dict[str, Any]]:
    """Newest first (created_at, then id), descending."""
    if trip_id not in _trips:
        raise KeyError("trip_not_found")
    rows = [deepcopy(s) for s in _stops.values() if s["trip_id"] == trip_id]
    rows.sort(key=lambda s: (s.get("created_at") or "", s["id"]), reverse=True)
    return rows


def collection_etag(trip_id: str) -> str:
    """Collection version = trip version (bumped when any stop changes)."""
    trip = _trips.get(trip_id)
    if trip is None:
        raise KeyError("trip_not_found")
    return etag_for(trip)


def get_stop(stop_id: str) -> dict[str, Any] | None:
    row = _stops.get(stop_id)
    return deepcopy(row) if row else None


def create_stop(
    trip_id: str,
    place: str,
    *,
    when: str | None = None,
    date_at: str | None = None,
) -> dict[str, Any]:
    if trip_id not in _trips:
        raise KeyError("trip_not_found")
    place = (place or "").strip()
    if not place:
        raise ValueError("empty_place")
    stop_id = _new_id("stop")
    row = {
        "id": stop_id,
        "trip_id": trip_id,
        "place": place,
        "visited": False,
        "when": when,
        "date_at": date_at,
        "created_at": _now(),
        "version": 1,
    }
    _stops[stop_id] = row
    _bump_trip(trip_id)
    return deepcopy(row)


def update_stop(
    stop_id: str,
    *,
    place: str | None = None,
    visited: bool | None = None,
    when: str | None = None,
    date_at: str | None = None,
) -> dict[str, Any]:
    row = _stops.get(stop_id)
    if row is None:
        raise KeyError("stop_not_found")
    if place is not None:
        place = place.strip()
        if not place:
            raise ValueError("empty_place")
        row["place"] = place
    if visited is not None:
        row["visited"] = bool(visited)
    if when is not None:
        row["when"] = when
    if date_at is not None:
        row["date_at"] = date_at
    row["version"] = int(row.get("version") or 1) + 1
    _bump_trip(row["trip_id"])
    return deepcopy(row)


def delete_stop(stop_id: str) -> None:
    row = _stops.get(stop_id)
    if row is None:
        raise KeyError("stop_not_found")
    trip_id = row["trip_id"]
    del _stops[stop_id]
    _bump_trip(trip_id)


def idem_get(key: str) -> dict[str, Any] | None:
    row = _idem.get(key)
    return deepcopy(row) if row else None


def idem_begin(key: str) -> bool:
    if key in _idem or key in _idem_inflight:
        return False
    _idem_inflight.add(key)
    return True


def idem_finish(
    key: str,
    status: int,
    body: Any,
    location: str | None = None,
    *,
    headers: dict[str, str] | None = None,
) -> None:
    _idem_inflight.discard(key)
    _idem[key] = {
        "status": status,
        "body": deepcopy(body),
        "location": location,
        "headers": dict(headers or {}),
    }


def idem_fail(key: str) -> None:
    _idem_inflight.discard(key)


def idem_inflight(key: str) -> bool:
    return key in _idem_inflight


def get_profile() -> dict[str, Any]:
    return deepcopy(_profile)


def update_profile(*, display_name: str | None = None) -> dict[str, Any]:
    if display_name is not None:
        display_name = display_name.strip()
        if not display_name:
            raise ValueError("empty_display_name")
        _profile["display_name"] = display_name
    return deepcopy(_profile)
