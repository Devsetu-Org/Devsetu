#!/usr/bin/env python3
"""TravelBuddy server — process that listens for the frontend."""

from __future__ import annotations

import os

import uvicorn
from fastapi import FastAPI

PORT = int(os.environ.get("TRAVELBUDDY_PORT", "8080"))

app = FastAPI()

# TODO: add a GET /health handler


def main() -> None:
    # TODO: start listening on loopback
    raise SystemExit("not listening yet")


if __name__ == "__main__":
    main()
