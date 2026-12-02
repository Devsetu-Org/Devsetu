#!/usr/bin/env bash
# api-f2: plant scoring-service starter (python|go).
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_language_toolchain
fresh_yards
write_language_marker
write_seed match-id "$MATCH_ID_DEFAULT"
write_seed scoring-port "$SCORING_PORT"

plant_variant scoring-service scoring-service
ok "scoring-service ($LAB_LANGUAGE) planted for api-f2-read-the-request"
