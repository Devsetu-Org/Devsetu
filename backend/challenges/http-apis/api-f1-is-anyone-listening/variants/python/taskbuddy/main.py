#!/usr/bin/env python3
"""TaskBuddy server — shared lists for the website."""

from __future__ import annotations

import os

import uvicorn
from fastapi import FastAPI

PORT = int(os.environ.get("TASKBUDDY_PORT", "8080"))

app = FastAPI()

# TODO: add a GET /health handler


def main() -> None:
    # TODO: start listening on loopback
    raise SystemExit("not listening yet")


if __name__ == "__main__":
    main()
