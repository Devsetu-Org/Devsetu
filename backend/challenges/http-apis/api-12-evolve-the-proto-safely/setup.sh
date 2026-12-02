#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
ensure_language_toolchain; fresh_yards; write_language_marker
host_src="$(lab_dir)/variants/${LAB_LANGUAGE}"
in_box "rm -rf $YARDS/*; install -d -o learner -g learner -m 755 $YARDS"
tar -C "$host_src" -cf - . | kubectl --request-timeout="$KUBECTL_EXEC_TIMEOUT"   -n "$LEARNER_NS" exec -i "$BOX_POD" -c "$BOX_CONTAINER" --   bash -c "tar -C $YARDS -xf - && chown -R learner:learner $YARDS"
ok "api-12 planted"
