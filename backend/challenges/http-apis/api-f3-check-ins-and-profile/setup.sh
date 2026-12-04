#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_language_toolchain
fresh_yards
write_language_marker
write_seed travelbuddy-port "$SCORING_PORT"

plant_variant travelbuddy travelbuddy
ok "travelbuddy ($LAB_LANGUAGE) planted for api-f3-check-ins-and-profile"
