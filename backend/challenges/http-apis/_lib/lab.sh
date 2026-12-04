# Shared helpers for HTTP & APIs labs (TravelBuddy). Sourced, not run.
#
# Dual language: LAB_LANGUAGE=python|go (default python). Setup plants
# variants/$LAB_LANGUAGE into ~/travelbuddy (legacy path var YARDS) when used
# from a linux-box setup. Code-lab labs sync the variant tree via the editor.
# Graders are black-box HTTP against 127.0.0.1 — no language branching required.
#
# Env from the backend: LEARNER_NS, BOX_POD, BOX_CONTAINER, CHALLENGE_ID, LAB_LANGUAGE.

source "$(dirname "${BASH_SOURCE[0]}")/../../linux/_lib/lab.sh"

HOME_L=/home/learner
# Workspace root for planted services (dest of plant_variant). Historically named YARDS.
YARDS=$HOME_L
SEED=/root/.lab
SCORING_PORT="${SCORING_PORT:-8080}"
TRIP_ID_DEFAULT=trip_goa

LAB_LANGUAGE="${LAB_LANGUAGE:-python}"
case "$LAB_LANGUAGE" in
  python|go) ;;
  *) fail "LAB_LANGUAGE must be python or go (got: $LAB_LANGUAGE)"; exit 1 ;;
esac

# --------------------------------------------------------------------------------------
# Seed / ticket
# --------------------------------------------------------------------------------------

seed_dir() {
  in_box "install -d -m 700 $SEED"
}

write_seed() {
  in_box "printf '%s\n' $(printf '%q' "$2") > $SEED/$1"
}

seed_value() {
  in_box "cat $SEED/$1 2>/dev/null" || true
}

# fresh_yards — wipe previous TravelBuddy / legacy trees and grader seed.
fresh_yards() {
  box_script <<EOF
rm -rf $HOME_L/travelbuddy $HOME_L/22yards $HOME_L/ticket $HOME_L/answers
rm -rf $SEED
install -d -m 700 $SEED
install -d -o learner -g learner -m 755 $HOME_L/ticket $HOME_L/answers
EOF
}

# --------------------------------------------------------------------------------------
# Toolchains (installed on demand; egress may be required the first time)
# --------------------------------------------------------------------------------------

ensure_python() {
  box_script <<'EOF'
export DEBIAN_FRONTEND=noninteractive
if ! command -v python3 >/dev/null 2>&1; then
  apt-get update -qq
  apt-get install -y --no-install-recommends python3 >/dev/null
fi
python3 --version
EOF
}

ensure_go() {
  box_script <<'EOF'
export DEBIAN_FRONTEND=noninteractive
if ! command -v go >/dev/null 2>&1; then
  apt-get update -qq
  apt-get install -y --no-install-recommends golang-go >/dev/null
fi
go version
EOF
}

ensure_language_toolchain() {
  case "$LAB_LANGUAGE" in
    python) ensure_python ;;
    go) ensure_go ;;
  esac
}

# --------------------------------------------------------------------------------------
# Plant variant + run scoring-service
# --------------------------------------------------------------------------------------

# lab_dir — directory of the calling setup.sh / grade.sh (lab pack folder).
lab_dir() {
  pwd
}

# plant_variant <relative-src-under-lab> <dest-under-home>
# Copies variants/$LAB_LANGUAGE/<src> → ~/<dest> as learner-owned (e.g. ~/travelbuddy).
plant_variant() {
  local src=$1 dest=$2
  local host_src
  host_src="$(lab_dir)/variants/${LAB_LANGUAGE}/${src}"
  [[ -d "$host_src" ]] || fail "missing variant tree: $host_src"
  in_box "rm -rf $YARDS/$dest && install -d -o learner -g learner -m 755 $YARDS/$dest"
  # Stream a tar of the variant into the box.
  tar -C "$host_src" -cf - . | kubectl --request-timeout="$KUBECTL_EXEC_TIMEOUT" \
    -n "$LEARNER_NS" exec -i "$BOX_POD" -c "$BOX_CONTAINER" -- \
    bash -c "tar -C $YARDS/$dest -xf - && chown -R learner:learner $YARDS/$dest"
}

write_language_marker() {
  write_seed language "$LAB_LANGUAGE"
  in_box "printf '%s\n' $(printf '%q' "$LAB_LANGUAGE") > $YARDS/LANGUAGE && chown learner:learner $YARDS/LANGUAGE"
}

# stop_scoring — kill anything bound to SCORING_PORT.
stop_scoring() {
  in_box "fuser -k ${SCORING_PORT}/tcp 2>/dev/null || true; sleep 0.3; true"
}

# start_scoring — launch ~/travelbuddy for the planted language.
start_scoring() {
  stop_scoring
  case "$LAB_LANGUAGE" in
    python)
      box_script <<EOF
cd $YARDS/travelbuddy
runuser -u learner -- env HOME=$HOME_L \
  TRAVELBUDDY_PORT=$SCORING_PORT \
  nohup python3 main.py >$YARDS/travelbuddy.out 2>&1 &
echo \$! > $SEED/scoring.pid
EOF
      ;;
    go)
      box_script <<EOF
cd $YARDS/travelbuddy
runuser -u learner -- env HOME=$HOME_L \
  TRAVELBUDDY_PORT=$SCORING_PORT \
  nohup go run . >$YARDS/travelbuddy.out 2>&1 &
echo \$! > $SEED/scoring.pid
EOF
      ;;
  esac
  # Wait for /health
  local i
  for i in $(seq 1 40); do
    if in_box "curl -sf http://127.0.0.1:${SCORING_PORT}/health" >/dev/null 2>&1; then
      return 0
    fi
    sleep 0.5
  done
  in_box "tail -n 40 $YARDS/travelbuddy.out 2>/dev/null || true" || true
  fail "travelbuddy did not become healthy on :${SCORING_PORT}"
  exit 1
}

# curl_box — HTTP from inside the box (grader).
curl_box() {
  in_box "curl -sS $*"
}

# curl_box_code <curl args...> — print only HTTP status code.
curl_box_code() {
  in_box "curl -sS -o /tmp/api_body -w '%{http_code}' $*"
}
