#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
ensure_language_toolchain; fresh_yards; write_language_marker
plant_variant scorecard-service scorecard-service
ok "api-09-overs-is-not-a-number planted"
