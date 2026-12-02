#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
ensure_language_toolchain
fresh_yards
write_language_marker
plant_variant match-service match-service
ok "api-06-paging-fixtures-that-keep-changing planted ($LAB_LANGUAGE)"
