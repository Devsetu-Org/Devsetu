#!/usr/bin/env python3
"""Browser-like preflight + credentialed calls."""

from __future__ import annotations

import json
import os
import urllib.request

BASE = os.environ.get("TRAVELBUDDY_BASE", "http://127.0.0.1:8080")
APP = "http://localhost:5173"
EVIL = "http://localhost:9999"


def req(method, path, origin, body=None):
    data = None if body is None else json.dumps(body).encode()
    headers = {"Origin": origin}
    if body is not None:
        headers["Content-Type"] = "application/json"
    if method in ("POST", "PATCH", "DELETE") and body is not None:
        pre = urllib.request.Request(
            BASE + path,
            method="OPTIONS",
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": method,
                "Access-Control-Request-Headers": "content-type",
            },
        )
        with urllib.request.urlopen(pre) as resp:
            print("preflight", method, path, "from", origin, "->", resp.status, dict(resp.headers))
    r = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(r) as resp:
            print(
                method,
                path,
                "->",
                resp.status,
                resp.headers.get("Access-Control-Allow-Origin"),
                resp.read()[:120],
            )
    except Exception as e:
        print(method, path, "error", e)


def main():
    req("GET", "/trips", APP)
    req("POST", "/trips", APP, {"name": "Browser trip"})
    req("POST", "/trips/trip_goa/stops", APP, {"date": "", "place": "X"})
    req("PATCH", "/profile", APP, {"display_name": "Ada"})
    req("GET", "/trips", EVIL)


if __name__ == "__main__":
    main()
