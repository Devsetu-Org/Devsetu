#!/usr/bin/env bash
# api-f1-is-anyone-listening: plant the TaskBuddy server starter (python|go).
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_language_toolchain
fresh_yards
write_language_marker
write_seed taskbuddy-port "$SCORING_PORT"

plant_variant taskbuddy taskbuddy
ok "taskbuddy ($LAB_LANGUAGE) planted for api-f1-is-anyone-listening"
