"""In-memory data — trips, stops, city places, and profile."""

from __future__ import annotations

from copy import deepcopy
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

_trips: dict[str, dict[str, Any]] = {
    "trip_goa": {"id": "trip_goa", "name": "Goa week"},
}

_stops: dict[str, dict[str, Any]] = {
    "stop_goa_panaji": {
        "id": "stop_goa_panaji",
        "trip_id": "trip_goa",
        "place": "Panaji",
        "visited": False,
        "created_at": "2026-03-01T09:00:00+00:00",
    },
}

_cities: dict[str, dict[str, Any]] = {
    "city_goa": {"id": "city_goa", "name": "Goa"},
}

_PLACE_SEED = [
    "Anjuna", "Calangute", "Panaji", "Baga", "Candolim", "Vagator", "Morjim",
    "Colva", "Palolem", "Agonda", "Margao", "Mapusa", "Arambol", "Chapora",
    "Assagao", "Siolim", "Betalbatim", "Majorda", "Benaulim", "Varca",
    "Cavelossim", "Mobor", "Canacona", "Quepem", "Ponda", "Old Goa", "Dona Paula",
    "Miramar", "Caranzalem", "Bambolim", "Reis Magos", "Fort Aguada", "Sinquerim",
    "Nerul", "Saligao", "Parra", "Guirim", "Aldona", "Britona", "Moira",
    "Socorro", "Porvorim", "Ribandar", "Cortalim", "Vasco",
]

_places: dict[str, dict[str, Any]] = {}
for i, name in enumerate(_PLACE_SEED, start=1):
    pid = f"place_goa_{i:02d}"
    _places[pid] = {
        "id": pid,
        "city_id": "city_goa",
        "name": name,
        "created_at": f"2026-03-01T10:{i:02d}:00+00:00",
    }

_profile: dict[str, Any] = {"display_name": "Traveler"}


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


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
    rows = [deepcopy(s) for s in _stops.values() if s["trip_id"] == trip_id]
    rows.sort(key=lambda s: (s.get("created_at") or "", s["id"]), reverse=True)
    return rows


def get_stop(stop_id: str) -> dict[str, Any] | None:
    row = _stops.get(stop_id)
    return deepcopy(row) if row else None


def create_stop(trip_id: str, place: str) -> dict[str, Any]:
    if trip_id not in _trips:
        raise KeyError("trip_not_found")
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
        "created_at": _now(),
    }
    _stops[stop_id] = row
    return deepcopy(row)


def update_stop(
    stop_id: str,
    *,
    place: str | None = None,
    visited: bool | None = None,
) -> dict[str, Any]:
    row = _stops.get(stop_id)
    if row is None:
        raise KeyError("stop_not_found")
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
    return deepcopy(row)


def delete_stop(stop_id: str) -> None:
    if stop_id not in _stops:
        raise KeyError("stop_not_found")
    del _stops[stop_id]


def list_places(city_id: str) -> list[dict[str, Any]]:
    """Newest first (created_at, then id) — browse catalog."""
    if city_id not in _cities:
        raise KeyError("city_not_found")
    rows = [deepcopy(p) for p in _places.values() if p["city_id"] == city_id]
    rows.sort(key=lambda p: (p.get("created_at") or "", p["id"]), reverse=True)
    return rows


def create_place(city_id: str, name: str) -> dict[str, Any]:
    if city_id not in _cities:
        raise KeyError("city_not_found")
    name = (name or "").strip()
    if not name:
        raise ValueError("empty_name")
    place_id = _new_id("place")
    row = {
        "id": place_id,
        "city_id": city_id,
        "name": name,
        "created_at": _now(),
    }
    _places[place_id] = row
    return deepcopy(row)


def delete_place(place_id: str) -> None:
    if place_id not in _places:
        raise KeyError("place_not_found")
    del _places[place_id]


def get_profile() -> dict[str, Any]:
    return deepcopy(_profile)


def update_profile(*, display_name: str | None = None) -> dict[str, Any]:
    if display_name is not None:
        display_name = display_name.strip()
        if not display_name:
            raise ValueError("empty_display_name")
        _profile["display_name"] = display_name
    return deepcopy(_profile)
