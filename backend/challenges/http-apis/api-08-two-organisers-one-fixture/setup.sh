#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
ensure_language_toolchain; fresh_yards; write_language_marker
plant_variant match-service match-service
ok "api-08-two-organisers-one-fixture planted"
