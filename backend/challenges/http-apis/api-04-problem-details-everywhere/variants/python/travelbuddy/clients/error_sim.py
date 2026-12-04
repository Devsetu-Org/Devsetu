#!/usr/bin/env python3
"""Exercise inconsistent error shapes against TravelBuddy."""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request

BASE = os.environ.get("TRAVELBUDDY_BASE", "http://127.0.0.1:8080")


def call(method, path, body=None):
    data = None
    headers = {}
    if body is not None:
        data = json.dumps(body).encode()
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as resp:
            return resp.status, dict(resp.headers), resp.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers), e.read().decode()


def main():
    print("=== error_sim ===")
    for label, method, path, body in [
        ("empty trip name", "POST", "/trips", {"name": "  "}),
        ("bad stop date", "POST", "/trips/trip_goa/stops", {"date": "", "place": "X"}),
        ("missing trip", "GET", "/trips/no_such_trip", None),
        ("wrong method", "POST", "/trips/trip_goa", None),
        ("unknown path", "GET", "/nope", None),
    ]:
        code, hdrs, body_text = call(method, path, body)
        ct = hdrs.get("Content-Type") or hdrs.get("content-type")
        print(f"{label}: {method} {path} -> {code} ct={ct!r} body={body_text[:100]!r}")


if __name__ == "__main__":
    main()
