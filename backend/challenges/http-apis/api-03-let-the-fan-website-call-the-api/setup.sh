#!/usr/bin/env bash
# api-03-let-the-fan-website-call-the-api: plant travelbuddy starter.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_language_toolchain
fresh_yards
write_language_marker
write_seed travelbuddy-port "$SCORING_PORT"

plant_variant travelbuddy travelbuddy

ok "travelbuddy ($LAB_LANGUAGE) planted for api-03-let-the-fan-website-call-the-api"
