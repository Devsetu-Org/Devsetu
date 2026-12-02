#!/usr/bin/env bash
# api-03: plant broken scorecard-service CORS (python|go).
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_language_toolchain
fresh_yards
write_language_marker
write_seed scorecard-port "$SCORING_PORT"

plant_variant scorecard-service scorecard-service

box_script <<EOF
install -d -o learner -g learner -m 755 $YARDS/bin
cat > $YARDS/bin/restart-scorecard <<'SH'
#!/usr/bin/env bash
set -euo pipefail
LANG=\$(cat /home/learner/22yards/LANGUAGE 2>/dev/null || echo python)
PORT=\${SCORECARD_PORT:-\${SCORING_PORT:-8080}}
fuser -k "\${PORT}/tcp" 2>/dev/null || true
sleep 0.3
cd /home/learner/22yards/scorecard-service
export SCORECARD_PORT=\$PORT SCORING_PORT=\$PORT
case "\$LANG" in
  go) nohup go run . >/home/learner/22yards/scorecard-service.out 2>&1 & ;;
  *) nohup python3 main.py >/home/learner/22yards/scorecard-service.out 2>&1 & ;;
esac
echo "restarted scorecard-service (\$LANG) on :\$PORT"
for i in \$(seq 1 40); do
  curl -sf "http://127.0.0.1:\${PORT}/health" >/dev/null && exit 0
  sleep 0.25
done
echo "health check failed; see ~/22yards/scorecard-service.out" >&2
exit 1
SH
chmod 755 $YARDS/bin/restart-scorecard
chown -R learner:learner $YARDS
EOF

stop_scoring
box_script <<EOF
cd $YARDS/scorecard-service
case "$LAB_LANGUAGE" in
  go)
    runuser -u learner -- env HOME=$HOME_L SCORECARD_PORT=$SCORING_PORT \
      nohup go run . >$YARDS/scorecard-service.out 2>&1 &
    ;;
  *)
    runuser -u learner -- env HOME=$HOME_L SCORECARD_PORT=$SCORING_PORT \
      nohup python3 main.py >$YARDS/scorecard-service.out 2>&1 &
    ;;
esac
echo \$! > $SEED/scorecard.pid
EOF
ok=0
for _ in $(seq 1 40); do
  if in_box "curl -sf http://127.0.0.1:${SCORING_PORT}/health" >/dev/null 2>&1; then ok=1; break; fi
  sleep 0.25
done
[[ "$ok" == 1 ]] || fail "scorecard-service failed to become healthy"
ok "scorecard-service ($LAB_LANGUAGE) on :$SCORING_PORT"
