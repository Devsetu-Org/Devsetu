"""In-memory TravelBuddy store — trips and stops for REST + GraphQL explore."""

from __future__ import annotations

from copy import deepcopy
from typing import Any

_trips: dict[str, dict[str, Any]] = {
    "trip_goa": {"id": "trip_goa", "name": "Goa week"},
    "trip_himalaya": {"id": "trip_himalaya", "name": "Himalaya trek"},
}

_stops: dict[str, dict[str, Any]] = {
    "stop_goa_1": {
        "id": "stop_goa_1",
        "trip_id": "trip_goa",
        "date": "2026-12-01",
        "place": "Calangute",
    },
    "stop_goa_2": {
        "id": "stop_goa_2",
        "trip_id": "trip_goa",
        "date": "2026-12-02",
        "place": "Panaji",
    },
}


def get_trip(trip_id: str) -> dict[str, Any] | None:
    row = _trips.get(trip_id)
    return deepcopy(row) if row else None


def list_stops(trip_id: str) -> list[dict[str, Any]]:
    return [deepcopy(s) for s in _stops.values() if s["trip_id"] == trip_id]


def list_trips() -> list[dict[str, Any]]:
    return [deepcopy(v) for v in _trips.values()]
