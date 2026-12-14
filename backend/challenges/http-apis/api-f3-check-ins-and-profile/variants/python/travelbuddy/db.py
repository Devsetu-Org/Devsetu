"""In-memory TravelBuddy store — helpers for trip, stop, and profile routes.

This module is the small "database" for TravelBuddy in this lab.
Routes should call these helpers instead of editing the dictionaries
directly. Each helper returns a *copy* of the data so callers cannot
accidentally change the store by mutating the response.
"""

from __future__ import annotations

from copy import deepcopy
from typing import Any
from uuid import uuid4

# Planted starter trips. Keys are trip ids; values are the trip records.
_trips: dict[str, dict[str, Any]] = {
    "trip_goa": {"id": "trip_goa", "name": "Goa week"},
    "trip_himalaya": {"id": "trip_himalaya", "name": "Himalaya trek"},
}

_stops: dict[str, dict[str, Any]] = {}
_profile: dict[str, Any] = {"display_name": "Traveler"}


def _new_id(prefix: str) -> str:
    """Build a unique id like trip_a1b2c3d4 or stop_a1b2c3d4."""
    return f"{prefix}_{uuid4().hex[:8]}"


def list_trips() -> list[dict[str, Any]]:
    """Return every trip currently stored (as copies)."""
    return [deepcopy(v) for v in _trips.values()]


def get_trip(trip_id: str) -> dict[str, Any] | None:
    """Return one trip by id, or None when it does not exist."""
    row = _trips.get(trip_id)
    return deepcopy(row) if row else None


def create_trip(name: str) -> dict[str, Any]:
    """
    Add a new trip.

    Raises:
      ValueError("empty_name") when name is missing or only whitespace.
      ValueError("duplicate_name") when another trip already uses this name.
    """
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
    """
    Rename an existing trip.

    Raises:
      KeyError("trip_not_found") when trip_id is unknown.
      ValueError("empty_name") when the new name is empty or only whitespace.
      ValueError("duplicate_name") when another trip already uses this name.
    """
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
    """
    Remove a trip by id.

    Raises:
      KeyError("trip_not_found") when trip_id is unknown.
    """
    if trip_id not in _trips:
        raise KeyError("trip_not_found")
    del _trips[trip_id]


def list_stops(trip_id: str) -> list[dict[str, Any]]:
    """
    Return every stop for a trip (as copies).

    Raises:
      KeyError("trip_not_found") when trip_id is unknown.
    """
    if trip_id not in _trips:
        raise KeyError("trip_not_found")
    return [deepcopy(s) for s in _stops.values() if s["trip_id"] == trip_id]


def create_stop(trip_id: str, date: str, place: str) -> dict[str, Any]:
    """
    Add a stop to a trip. One stop per trip per date.

    Raises:
      KeyError("trip_not_found") when trip_id is unknown.
      ValueError("empty_date") when date is missing or only whitespace.
      ValueError("empty_place") when place is missing or only whitespace.
      ValueError("duplicate_date") when this trip already has that date.
    """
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
    """
    Remove a stop by id.

    Raises:
      KeyError("stop_not_found") when stop_id is unknown.
    """
    if stop_id not in _stops:
        raise KeyError("stop_not_found")
    del _stops[stop_id]


def get_profile() -> dict[str, Any]:
    """Return the profile (as a copy)."""
    return deepcopy(_profile)


def update_profile(*, display_name: str | None = None) -> dict[str, Any]:
    """
    Update the profile display name.

    Raises:
      ValueError("empty_display_name") when display_name is empty or only whitespace.
    """
    if display_name is not None:
        display_name = display_name.strip()
        if not display_name:
            raise ValueError("empty_display_name")
        _profile["display_name"] = display_name
    return deepcopy(_profile)
