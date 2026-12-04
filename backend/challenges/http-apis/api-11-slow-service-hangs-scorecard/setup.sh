#!/usr/bin/env bash
# api-11-slow-service-hangs-scorecard: plant travelbuddy starter.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_language_toolchain
fresh_yards
write_language_marker
write_seed travelbuddy-port "$SCORING_PORT"

plant_variant travelbuddy travelbuddy
plant_variant notes notes
plant_variant protos protos

ok "travelbuddy ($LAB_LANGUAGE) planted for api-11-slow-service-hangs-scorecard"
