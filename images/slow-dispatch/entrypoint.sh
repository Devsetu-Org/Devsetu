#!/bin/sh
# Bind immediately; app returns 503 on /health until BOOT_DELAY_SECONDS elapses.
set -eu
exec uvicorn app:app --host 0.0.0.0 --port 8000
