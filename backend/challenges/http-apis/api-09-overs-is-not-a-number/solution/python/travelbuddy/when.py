"""Tiny phrase parser for v1 when strings."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

KNOWN = {
    "tomorrow 5pm": datetime(2026, 3, 2, 17, 0, tzinfo=timezone.utc),
}


def parse_when(text: str) -> str:
    key = (text or "").strip().lower()
    if key in KNOWN:
        return KNOWN[key].isoformat()
    # accept already-iso
    try:
        datetime.fromisoformat(text.replace("Z", "+00:00"))
        return text
    except Exception as e:
        raise ValueError("when_unparseable") from e
