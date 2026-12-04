#!/usr/bin/env python3
"""Replay a frontend session against the running TravelBuddy server."""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request

BASE = os.environ.get("TRAVELBUDDY_BASE", "http://127.0.0.1:8080")


def call(method, path, body=None, content_type="application/json"):
    data = None
    headers = {}
    if body is not None:
        if content_type == "application/json":
            data = json.dumps(body).encode()
            headers["Content-Type"] = "application/json"
        elif content_type is None:
            data = body if isinstance(body, (bytes, bytearray)) else str(body).encode()
        else:
            data = body if isinstance(body, (bytes, bytearray)) else str(body).encode()
            headers["Content-Type"] = content_type
    req = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as resp:
            return resp.status, dict(resp.headers), resp.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers), e.read().decode()


def main():
    print("=== website_sim: frontend session ===")

    # 1) Calangute — create appears saved but follow-up list misses it (store failure).
    code, hdrs, body = call(
        "POST",
        "/trips/trip_goa/stops",
        {"date": "__fail__", "place": "Calangute"},
    )
    print(
        f"[Calangute] POST /trips/trip_goa/stops -> status={code}; "
        f"Location={hdrs.get('Location') or hdrs.get('location')!r}; body={body[:80]!r}"
    )
    code2, _, body2 = call("GET", "/trips/trip_goa/stops")
    print(f"[Calangute] follow-up GET /trips/trip_goa/stops -> status={code2}; body={body2[:120]!r}")

    # 2) Goa Weekend — create without Location.
    code, hdrs, body = call("POST", "/trips", {"name": "Goa Weekend"})
    loc = hdrs.get("Location") or hdrs.get("location")
    print(f"[Goa Weekend] POST /trips -> status={code}; Location={loc!r}; body={body[:80]!r}")

    # 3) Wrong media type accepted.
    code, hdrs, body = call("POST", "/trips", "Trip", content_type="text/plain")
    print(f"[media-type] POST /trips Content-Type=text/plain -> status={code}; body={body[:80]!r}")

    # 4) Undocumented shortcut.
    code, hdrs, body = call(
        "POST",
        "/stops",
        {"trip_id": "trip_himalaya", "date": "2026-12-03", "place": "Manali"},
    )
    print(f"[shortcut] POST /stops -> status={code}; body={body[:80]!r}")


if __name__ == "__main__":
    main()
