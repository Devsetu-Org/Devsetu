#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
ensure_language_toolchain; fresh_yards; write_language_marker
# Plant entire language variant (match-service + scorecard-service)
host_src="$(lab_dir)/variants/${LAB_LANGUAGE}"
[[ -d "$host_src" ]] || fail "missing $host_src"
in_box "rm -rf $YARDS/*; install -d -o learner -g learner -m 755 $YARDS"
tar -C "$host_src" -cf - . | kubectl --request-timeout="$KUBECTL_EXEC_TIMEOUT"   -n "$LEARNER_NS" exec -i "$BOX_POD" -c "$BOX_CONTAINER" --   bash -c "tar -C $YARDS -xf - && chown -R learner:learner $YARDS"
ok "api-11 planted"
