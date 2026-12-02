#!/usr/bin/env bash
# api-01: plant broken scoring-service (python|go) and start it.
# Ticket copy lives in the UI Description tab.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

ensure_language_toolchain
fresh_yards
write_language_marker
write_seed match-id "$MATCH_ID_DEFAULT"
write_seed scoring-port "$SCORING_PORT"

plant_variant scoring-service scoring-service

# Restart helper the learner uses after editing.
box_script <<EOF
install -d -o learner -g learner -m 755 $YARDS/bin
cat > $YARDS/bin/restart-scoring <<'SH'
#!/usr/bin/env bash
set -euo pipefail
LANG=\$(cat /home/learner/22yards/LANGUAGE 2>/dev/null || echo python)
PORT=\${SCORING_PORT:-8080}
STORE=/home/learner/22yards/scoring-service/data/store.json
fuser -k "\${PORT}/tcp" 2>/dev/null || true
sleep 0.3
cd /home/learner/22yards/scoring-service
export SCORING_PORT=\$PORT STORE_PATH=\$STORE
case "\$LANG" in
  go)
    nohup go run . >/home/learner/22yards/scoring-service.out 2>&1 &
    ;;
  *)
    nohup python3 main.py >/home/learner/22yards/scoring-service.out 2>&1 &
    ;;
esac
echo "restarted scoring-service (\$LANG) on :\$PORT"
for i in \$(seq 1 40); do
  curl -sf "http://127.0.0.1:\${PORT}/health" >/dev/null && exit 0
  sleep 0.25
done
echo "health check failed; see ~/22yards/scoring-service.out" >&2
exit 1
SH
chmod 755 $YARDS/bin/restart-scoring
chown -R learner:learner $YARDS
EOF

start_scoring
ok "scoring-service ($LAB_LANGUAGE) on :$SCORING_PORT; match $MATCH_ID_DEFAULT"
