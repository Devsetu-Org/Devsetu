#!/usr/bin/env bash
# api-10-grpc-playing-xi: plant travelbuddy starter.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_language_toolchain
fresh_yards
write_language_marker
write_seed travelbuddy-port "$SCORING_PORT"

plant_variant travelbuddy travelbuddy
plant_variant notes notes
# also plant protos if present
if [[ -d "$(lab_dir)/variants/${LAB_LANGUAGE}/protos" ]]; then plant_variant protos protos; fi

ok "travelbuddy ($LAB_LANGUAGE) planted for api-10-grpc-playing-xi"
