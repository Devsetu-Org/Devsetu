# Sourced by runner/verify.sh on projects-lab. Starts a learner-owned Postgres.
# Requires projects-lab:v0.2+ (postgresql + python3-psycopg2).

PGDATA="${PGDATA:-$HOME/pgdata}"
PGHOST="${PGHOST:-/tmp}"
PGPORT="${PGPORT:-5432}"
PGDATABASE="${PGDATABASE:-yards}"
PGUSER="${PGUSER:-learner}"
export PGDATA PGHOST PGPORT PGDATABASE PGUSER

pg_bin_dir() {
  ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1
}

ensure_pg_path() {
  local b
  b="$(pg_bin_dir)"
  [[ -n "$b" ]] || { echo "FAIL postgres_binaries (rebuild projects-lab:v0.2+)"; return 1; }
  export PATH="$b:$PATH"
}

# Start the Postgres cluster only (default DB `postgres`). Does not create $PGDATABASE.
start_postgres_server() {
  ensure_pg_path || return 1
  mkdir -p "$PGDATA"
  if [[ ! -f "$PGDATA/PG_VERSION" ]]; then
    initdb -D "$PGDATA" -U "$PGUSER" --auth-local=trust --auth-host=trust >/tmp/initdb.out 2>&1 \
      || { echo "FAIL initdb"; tail -n 40 /tmp/initdb.out; return 1; }
  fi
  # Unix socket in /tmp so non-root works without /var/run/postgresql.
  if ! pg_ctl -D "$PGDATA" status >/dev/null 2>&1; then
    pg_ctl -D "$PGDATA" -o "-p $PGPORT -k $PGHOST" -l "$HOME/pg.log" start >/tmp/pg_ctl.out 2>&1 \
      || { echo "FAIL pg_ctl_start"; tail -n 40 /tmp/pg_ctl.out "$HOME/pg.log" 2>/dev/null; return 1; }
  fi
  for _ in $(seq 1 40); do
    pg_isready -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" >/dev/null 2>&1 && break
    sleep 0.25
  done
  pg_isready -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" >/dev/null 2>&1 \
    || { echo "FAIL pg_isready"; return 1; }
  psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d postgres -v ON_ERROR_STOP=1 -c "SELECT 1" >/dev/null \
    || { echo "FAIL postgres_super_connect"; return 1; }
  echo "PASS postgres_ready"
}

# Start cluster and ensure app database $PGDATABASE exists (later labs).
start_yards_postgres() {
  start_postgres_server || return 1
  psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d postgres -tc \
    "SELECT 1 FROM pg_database WHERE datname='$PGDATABASE'" | grep -q 1 \
    || psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d postgres -c "CREATE DATABASE $PGDATABASE;" >/dev/null
}

stop_yards_postgres() {
  ensure_pg_path 2>/dev/null || true
  pg_ctl -D "$PGDATA" stop -m fast >/dev/null 2>&1 || true
}

psql_yards() {
  psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDATABASE" -v ON_ERROR_STOP=1 "$@"
}
