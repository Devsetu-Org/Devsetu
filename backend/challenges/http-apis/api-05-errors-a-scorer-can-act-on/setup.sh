#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
ensure_language_toolchain
fresh_yards
write_language_marker
plant_variant scoring-service scoring-service
ok "api-05-errors-a-scorer-can-act-on planted ($LAB_LANGUAGE)"
