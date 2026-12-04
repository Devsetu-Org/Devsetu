"""In-memory TravelBuddy store.

Trips and stops live in process memory. Restarting clears everything except the seed.
"""

from __future__ import annotations

from copy import deepcopy
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


_trips: dict[str, dict[str, Any]] = {
    "trip_goa": {
        "id": "trip_goa",
        "name": "Goa week",
        "status": "active",
        "description": "Beach week notes",
        "version": 1,
    },
    "trip_timeline": {
        "id": "trip_timeline",
        "name": "Trip timeline",
        "status": "active",
        "description": "",
        "version": 1,
    },
    "trip_archived": {
        "id": "trip_archived",
        "name": "Old Europe trip",
        "status": "archived",
        "description": "",
        "version": 1,
    },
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
    tid = f"stop_tl_{i:02d}"
    _stops[tid] = {
        "id": tid,
        "trip_id": "trip_timeline",
        "place": f"Stop {i:02d}",
        "visited": i % 7 == 0,
        "when": None,
        "date_at": None,
        "created_at": f"2026-03-01T10:{i:02d}:00+00:00",
        "version": 1,
    }

_idem: dict[str, dict[str, Any]] = {}
_idem_inflight: set[str] = set()


def _new_id(prefix: str) -> str:
    return f"{prefix}_{uuid4().hex[:8]}"


def list_trips() -> list[dict[str, Any]]:
    return [deepcopy(v) for v in _trips.values()]


def get_trip(trip_id: str) -> dict[str, Any] | None:
    row = _trips.get(trip_id)
    return deepcopy(row) if row else None


def create_trip(name: str, description: str = "") -> dict[str, Any]:
    name = (name or "").strip()
    if not name:
        raise ValueError("empty_name")
    for row in _trips.values():
        if row["name"] == name:
            raise ValueError("duplicate_name")
    trip_id = _new_id("list")
    row = {"id": trip_id, "name": name, "status": "active", "description": description or "", "version": 1}
    _trips[trip_id] = row
    return deepcopy(row)


def update_trip(
    trip_id: str,
    *,
    name: str | None = None,
    status: str | None = None,
    description: str | None = None,
) -> dict[str, Any]:
    row = _trips.get(trip_id)
    if row is None:
        raise KeyError("trip_not_found")
    if row["status"] == "archived" and name is not None and name != row["name"]:
        raise ValueError("trip_archived")
    if name is not None:
        name = name.strip()
        if not name:
            raise ValueError("empty_name")
        for other_id, other in _trips.items():
            if other_id != trip_id and other["name"] == name:
                raise ValueError("duplicate_name")
        row["name"] = name
    if description is not None:
        row["description"] = description
    if status is not None:
        if status not in ("active", "archived"):
            raise ValueError("invalid_status")
        row["status"] = status
    row["version"] = int(row.get("version", 1)) + 1
    return deepcopy(row)


def delete_trip(trip_id: str) -> None:
    if trip_id not in _trips:
        raise KeyError("trip_not_found")
    del _trips[trip_id]
    for tid in [t for t, row in _stops.items() if row["trip_id"] == trip_id]:
        del _stops[tid]


def list_stops(trip_id: str) -> list[dict[str, Any]]:
    if trip_id not in _trips:
        raise KeyError("trip_not_found")
    rows = [deepcopy(t) for t in _stops.values() if t["trip_id"] == trip_id]
    rows.sort(key=lambda t: (t.get("created_at") or "", t["id"]))
    return rows


def get_stop(stop_id: str) -> dict[str, Any] | None:
    row = _stops.get(stop_id)
    return deepcopy(row) if row else None



def create_stop(trip_id: str, place: str, *, when: str | None = None, date_at: str | None = None) -> dict[str, Any]:
    lst = _trips.get(trip_id)
    if lst is None:
        raise KeyError("trip_not_found")
    if lst["status"] == "archived":
        raise ValueError("trip_archived")
    place = (place or "").strip()
    if not place:
        raise ValueError("empty_place")
    if len(place) > 200:
        raise ValueError("place_too_long")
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
    lst["version"] = int(lst.get("version", 1)) + 1
    return deepcopy(row)



def update_stop(
    stop_id: str,
    *,
    place: str | None = None,
    visited: bool | None = None,
    when: str | None = None,
    date_at: str | None = None,
    toggle_visited: bool | None = None,
) -> dict[str, Any]:
    row = _stops.get(stop_id)
    if row is None:
        raise KeyError("stop_not_found")
    lst = _trips.get(row["trip_id"])
    if lst is not None and lst["status"] == "archived":
        raise ValueError("trip_archived")
    if toggle_visited:
        row["visited"] = not bool(row.get("visited"))
    if place is not None:
        place = place.strip()
        if not place:
            raise ValueError("empty_place")
        if len(place) > 200:
            raise ValueError("place_too_long")
        row["place"] = place
    if visited is not None:
        if not isinstance(visited, bool):
            raise ValueError("invalid_visited")
        row["visited"] = visited
    if when is not None:
        row["when"] = when
    if date_at is not None:
        row["date_at"] = date_at
    row["version"] = int(row.get("version", 1)) + 1
    if lst is not None:
        lst["version"] = int(lst.get("version", 1)) + 1
    return deepcopy(row)



def delete_stop(stop_id: str) -> None:
    if stop_id not in _stops:
        raise KeyError("stop_not_found")
    trip_id = _stops[stop_id]["trip_id"]
    del _stops[stop_id]
    if trip_id in _trips:
        _trips[trip_id]["version"] = int(_trips[trip_id].get("version", 1)) + 1



def idem_get(key: str) -> dict[str, Any] | None:
    row = _idem.get(key)
    return deepcopy(row) if row else None


def idem_begin(key: str) -> bool:
    if key in _idem or key in _idem_inflight:
        return False
    _idem_inflight.add(key)
    return True


def idem_finish(key: str, status: int, body: dict[str, Any], location: str | None = None) -> None:
    _idem_inflight.discard(key)
    _idem[key] = {"status": status, "body": deepcopy(body), "location": location}


def idem_fail(key: str) -> None:
    _idem_inflight.discard(key)


def idem_inflight(key: str) -> bool:
    return key in _idem_inflight
