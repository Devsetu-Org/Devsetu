#!/usr/bin/env bash
# api-02: plant broken match-service (python|go). Ticket copy is in the UI.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_language_toolchain
fresh_yards
write_language_marker
write_seed match-port "$SCORING_PORT"

plant_variant match-service match-service

box_script <<EOF
install -d -o learner -g learner -m 755 $YARDS/bin
cat > $YARDS/bin/restart-match <<'SH'
#!/usr/bin/env bash
set -euo pipefail
LANG=\$(cat /home/learner/22yards/LANGUAGE 2>/dev/null || echo python)
PORT=\${MATCH_PORT:-\${SCORING_PORT:-8080}}
STORE=/home/learner/22yards/match-service/data/store.json
fuser -k "\${PORT}/tcp" 2>/dev/null || true
sleep 0.3
cd /home/learner/22yards/match-service
export MATCH_PORT=\$PORT SCORING_PORT=\$PORT STORE_PATH=\$STORE
case "\$LANG" in
  go) nohup go run . >/home/learner/22yards/match-service.out 2>&1 & ;;
  *) nohup python3 main.py >/home/learner/22yards/match-service.out 2>&1 & ;;
esac
echo "restarted match-service (\$LANG) on :\$PORT"
for i in \$(seq 1 40); do
  curl -sf "http://127.0.0.1:\${PORT}/health" >/dev/null && exit 0
  sleep 0.25
done
echo "health check failed; see ~/22yards/match-service.out" >&2
exit 1
SH
chmod 755 $YARDS/bin/restart-match
chown -R learner:learner $YARDS
EOF

# Reuse scoring port helpers: start whatever is under match-service via a thin wrapper.
stop_scoring
box_script <<EOF
cd $YARDS/match-service
case "$LAB_LANGUAGE" in
  go)
    runuser -u learner -- env HOME=$HOME_L MATCH_PORT=$SCORING_PORT STORE_PATH=$YARDS/match-service/data/store.json \
      nohup go run . >$YARDS/match-service.out 2>&1 &
    ;;
  *)
    runuser -u learner -- env HOME=$HOME_L MATCH_PORT=$SCORING_PORT STORE_PATH=$YARDS/match-service/data/store.json \
      nohup python3 main.py >$YARDS/match-service.out 2>&1 &
    ;;
esac
echo \$! > $SEED/match.pid
EOF
ok=0
for _ in $(seq 1 40); do
  if in_box "curl -sf http://127.0.0.1:${SCORING_PORT}/health" >/dev/null 2>&1; then ok=1; break; fi
  sleep 0.25
done
[[ "$ok" == 1 ]] || fail "match-service failed to become healthy"
ok "match-service ($LAB_LANGUAGE) on :$SCORING_PORT"
