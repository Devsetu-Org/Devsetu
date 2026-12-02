#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
ensure_language_toolchain; fresh_yards; write_language_marker
plant_variant match-service match-service
# Proto lives beside the service in the variant tree.
ok "api-10-grpc-playing-xi planted"
