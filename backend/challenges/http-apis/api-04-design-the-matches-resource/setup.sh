#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
ensure_language_toolchain; fresh_yards; write_language_marker
write_seed match-port "$SCORING_PORT"
plant_variant match-service match-service
ok "match-service planted ($LAB_LANGUAGE) — start via code-lab Submit or local runner"
