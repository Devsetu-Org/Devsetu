"""In-memory TravelBuddy store.

Lists and tasks live in process memory. Restarting clears everything except the seed.
"""

from __future__ import annotations

from copy import deepcopy
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


_lists: dict[str, dict[str, Any]] = {
    "trip_goa": {
        "id": "trip_goa",
        "name": "Hackathon prep",
        "status": "active",
        "description": "Shared prep list",
        "version": 1,
    },
    "trip_timeline": {
        "id": "trip_timeline",
        "name": "Everything — class list",
        "status": "active",
        "description": "",
        "version": 1,
    },
    "trip_archived": {
        "id": "trip_archived",
        "name": "Groceries",
        "status": "archived",
        "description": "",
        "version": 1,
    },
}

_tasks: dict[str, dict[str, Any]] = {
    "task_pack_laptop": {
        "id": "task_pack_laptop",
        "trip_id": "trip_goa",
        "place": "Pack laptop",
        "visited": False,
        "due": None,
        "date_at": None,
        "created_at": "2026-03-01T09:00:00+00:00",
        "version": 1,
    },
}
for i in range(1, 46):
    tid = f"task_class_{i:02d}"
    _tasks[tid] = {
        "id": tid,
        "trip_id": "trip_timeline",
        "place": f"Task {i:02d}",
        "visited": i % 7 == 0,
        "due": None,
        "date_at": None,
        "created_at": f"2026-03-01T10:{i:02d}:00+00:00",
        "version": 1,
    }

_idem: dict[str, dict[str, Any]] = {}
_idem_inflight: set[str] = set()


def _new_id(prefix: str) -> str:
    return f"{prefix}_{uuid4().hex[:8]}"


def list_lists() -> list[dict[str, Any]]:
    return [deepcopy(v) for v in _lists.values()]


def get_list(trip_id: str) -> dict[str, Any] | None:
    row = _lists.get(trip_id)
    return deepcopy(row) if row else None


def create_list(name: str, description: str = "") -> dict[str, Any]:
    name = (name or "").strip()
    if not name:
        raise ValueError("empty_name")
    for row in _lists.values():
        if row["name"] == name:
            raise ValueError("duplicate_name")
    trip_id = _new_id("list")
    row = {"id": trip_id, "name": name, "status": "active", "description": description or "", "version": 1}
    _lists[trip_id] = row
    return deepcopy(row)


def update_list(
    trip_id: str,
    *,
    name: str | None = None,
    status: str | None = None,
    description: str | None = None,
) -> dict[str, Any]:
    row = _lists.get(trip_id)
    if row is None:
        raise KeyError("trip_not_found")
    if row["status"] == "archived" and name is not None and name != row["name"]:
        raise ValueError("list_archived")
    if name is not None:
        name = name.strip()
        if not name:
            raise ValueError("empty_name")
        for other_id, other in _lists.items():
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


def delete_list(trip_id: str) -> None:
    if trip_id not in _lists:
        raise KeyError("trip_not_found")
    del _lists[trip_id]
    for tid in [t for t, row in _tasks.items() if row["trip_id"] == trip_id]:
        del _tasks[tid]


def list_tasks(trip_id: str) -> list[dict[str, Any]]:
    if trip_id not in _lists:
        raise KeyError("trip_not_found")
    rows = [deepcopy(t) for t in _tasks.values() if t["trip_id"] == trip_id]
    rows.sort(key=lambda t: (t.get("created_at") or "", t["id"]))
    return rows


def get_task(task_id: str) -> dict[str, Any] | None:
    row = _tasks.get(task_id)
    return deepcopy(row) if row else None


def create_task(trip_id: str, title: str, *, due: str | None = None, date_at: str | None = None) -> dict[str, Any]:
    lst = _lists.get(trip_id)
    if lst is None:
        raise KeyError("trip_not_found")
    if lst["status"] == "archived":
        raise ValueError("list_archived")
    title = (title or "").strip()
    if not title:
        raise ValueError("empty_title")
    if len(title) > 200:
        raise ValueError("title_too_long")
    task_id = _new_id("task")
    row = {
        "id": task_id,
        "trip_id": trip_id,
        "place": title,
        "visited": False,
        "due": due,
        "date_at": date_at,
        "created_at": _now(),
        "version": 1,
    }
    _tasks[task_id] = row
    lst["version"] = int(lst.get("version", 1)) + 1
    return deepcopy(row)


def update_task(
    task_id: str,
    *,
    title: str | None = None,
    visited: bool | None = None,
    due: str | None = None,
    date_at: str | None = None,
    toggle_visited: bool | None = None,
) -> dict[str, Any]:
    row = _tasks.get(task_id)
    if row is None:
        raise KeyError("stop_not_found")
    lst = _lists.get(row["trip_id"])
    if lst is not None and lst["status"] == "archived":
        raise ValueError("list_archived")
    if toggle_visited:
        row["visited"] = not bool(row.get("visited"))
    if title is not None:
        title = title.strip()
        if not title:
            raise ValueError("empty_title")
        if len(title) > 200:
            raise ValueError("title_too_long")
        row["place"] = title
    if visited is not None:
        if not isinstance(visited, bool):
            raise ValueError("invalid_done")
        row["visited"] = visited
    if due is not None:
        row["due"] = due
    if date_at is not None:
        row["date_at"] = date_at
    row["version"] = int(row.get("version", 1)) + 1
    if lst is not None:
        lst["version"] = int(lst.get("version", 1)) + 1
    return deepcopy(row)


def delete_task(task_id: str) -> None:
    if task_id not in _tasks:
        raise KeyError("stop_not_found")
    trip_id = _tasks[task_id]["trip_id"]
    del _tasks[task_id]
    if trip_id in _lists:
        _lists[trip_id]["version"] = int(_lists[trip_id].get("version", 1)) + 1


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
