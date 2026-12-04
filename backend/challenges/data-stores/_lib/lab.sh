# Shared helpers for 22 Yards Databases code-labs (data-*).
# Standing-box setup (optional) plants variants into ~/22yards.
# Submit path uses runner/verify.sh + pg_runner.sh on projects-lab.

source "$(dirname "${BASH_SOURCE[0]}")/../../linux/_lib/lab.sh"

HOME_L=/home/learner
YARDS=$HOME_L/22yards
SEED=/root/.lab
MATCH_PORT="${MATCH_PORT:-8080}"

LAB_LANGUAGE="${LAB_LANGUAGE:-python}"
case "$LAB_LANGUAGE" in
  python|go) ;;
  *) fail "LAB_LANGUAGE must be python or go (got: $LAB_LANGUAGE)"; exit 1 ;;
esac

write_seed() {
  in_box "install -d -m 700 $SEED; printf '%s\n' $(printf '%q' "$2") > $SEED/$1"
}

seed_value() {
  in_box "cat $SEED/$1 2>/dev/null" || true
}

fresh_yards() {
  box_script <<EOF
rm -rf $YARDS $HOME_L/ticket $HOME_L/answers $SEED
install -d -m 700 $SEED
install -d -o learner -g learner -m 755 $YARDS $HOME_L/ticket $HOME_L/answers
EOF
}

write_language_marker() {
  in_box "printf '%s\n' '$LAB_LANGUAGE' > $YARDS/LANGUAGE; chown learner:learner $YARDS/LANGUAGE"
}

plant_variant() {
  # plant_variant <relative-src-under-variants/\$LANG> <dest-under-YARDS>
  local src=$1 dest=$2
  local lab_dir
  lab_dir="$(cd "$(dirname "${BASH_SOURCE[1]}")" && pwd)"
  local from="$lab_dir/variants/$LAB_LANGUAGE/$src"
  box_script <<EOF
rm -rf $YARDS/$dest
mkdir -p $YARDS/$(dirname "$dest")
EOF
  box_copy_to "$from" "$YARDS/$dest"
  in_box "chown -R learner:learner $YARDS/$dest"
}

ensure_language_toolchain() {
  case "$LAB_LANGUAGE" in
    python)
      box_script <<'EOF'
command -v python3 >/dev/null
python3 -c 'import psycopg2' 2>/dev/null || echo 'WARN: psycopg2 missing (needs projects-lab:v0.2+)'
EOF
      ;;
    go) box_ok 'command -v go' || fail "go missing" ;;
  esac
}
