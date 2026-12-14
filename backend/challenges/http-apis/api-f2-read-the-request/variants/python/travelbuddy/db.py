"""In-memory trips — helpers for the trip routes.

This module is the small "database" for TravelBuddy in this lab.
Routes in trips.py should call these helpers instead of editing _trips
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


def _new_id(prefix: str) -> str:
    """Build a unique id like trip_a1b2c3d4."""
    short = uuid4().hex[:8]
    return f"{prefix}_{short}"


def list_trips() -> list[dict[str, Any]]:
    """Return every trip currently stored (as copies)."""
    results: list[dict[str, Any]] = []
    for trip in _trips.values():
        results.append(deepcopy(trip))
    return results


def get_trip(trip_id: str) -> dict[str, Any] | None:
    """Return one trip by id, or None when it does not exist."""
    trip = _trips.get(trip_id)
    if trip is None:
        return None
    return deepcopy(trip)


def create_trip(name: str) -> dict[str, Any]:
    """
    Add a new trip.

    Raises:
      ValueError("empty_name") when name is missing or only whitespace.
      ValueError("duplicate_name") when another trip already uses this name.
    """
    cleaned_name = (name or "").strip()
    if not cleaned_name:
        raise ValueError("empty_name")

    for existing in _trips.values():
        if existing["name"] == cleaned_name:
            raise ValueError("duplicate_name")

    trip_id = _new_id("trip")
    new_trip = {
        "id": trip_id,
        "name": cleaned_name,
    }
    _trips[trip_id] = new_trip
    return deepcopy(new_trip)


def update_trip(trip_id: str, *, name: str | None = None) -> dict[str, Any]:
    """
    Rename an existing trip.

    Pass name=... to change the name. Pass name=None to leave the name alone.

    Raises:
      KeyError("trip_not_found") when trip_id is unknown.
      ValueError("empty_name") when the new name is empty or only whitespace.
      ValueError("duplicate_name") when another trip already uses this name.
    """
    trip = _trips.get(trip_id)
    if trip is None:
        raise KeyError("trip_not_found")

    if name is not None:
        cleaned_name = name.strip()
        if not cleaned_name:
            raise ValueError("empty_name")

        for other_id, other_trip in _trips.items():
            same_name = other_trip["name"] == cleaned_name
            different_trip = other_id != trip_id
            if same_name and different_trip:
                raise ValueError("duplicate_name")

        trip["name"] = cleaned_name

    return deepcopy(trip)


def delete_trip(trip_id: str) -> None:
    """
    Remove a trip by id.

    Raises:
      KeyError("trip_not_found") when trip_id is unknown.
    """
    if trip_id not in _trips:
        raise KeyError("trip_not_found")
    del _trips[trip_id]
