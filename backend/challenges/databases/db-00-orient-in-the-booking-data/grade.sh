#!/usr/bin/env bash
# db-00: Investigation + one single-table query in ~/answers/query.sql (SQL tab).
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
use_showspot_db

answers=/home/learner/answers

answer() {
  local key=$1
  in_box "test -f $answers/$key && cat $answers/$key" 2>/dev/null | sed -e 's/[[:space:]]*$//' || true
}

trim() {
  sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//' <<<"$1"
}

# Lowercase + strip optional ".id" so "shows" and "shows.id" both pass FK-table answers.
norm_key() {
  local s
  s="$(trim "$1" | tr '[:upper:]' '[:lower:]')"
  s="${s%.id}"
  printf '%s' "$s"
}

venue_count="$(printf 'SELECT COUNT(*) FROM venues;\n' | sql_scalar | trim)"
hyderabad_venue="$(printf "SELECT name FROM venues WHERE city = 'Hyderabad';\n" | sql_scalar | trim)"
phone_customer="$(printf "SELECT name FROM customers WHERE phone = '9876543210';\n" | sql_scalar | trim)"
cancelled_count="$(printf "SELECT COUNT(*) FROM bookings WHERE status = 'cancelled';\n" | sql_scalar | trim)"
neon_runtime="$(printf "SELECT runtime_min FROM movies WHERE title = 'Neon Express';\n" | sql_scalar | trim)"

got_venues="$(trim "$(answer venueCount)")"
got_hyd="$(trim "$(answer hyderabadVenue)")"
got_cust="$(trim "$(answer phoneCustomer)")"
got_cancel="$(trim "$(answer cancelledCount)")"
got_pk="$(norm_key "$(answer bookingsPk)")"
got_show_fk="$(norm_key "$(answer showFkTarget)")"
got_seat_fk="$(norm_key "$(answer seatFkTarget)")"
got_neon="$(trim "$(answer neonRuntime)")"

[[ -n "$got_venues" && -n "$got_hyd" && -n "$got_cust" && -n "$got_cancel" \
  && -n "$got_pk" && -n "$got_show_fk" && -n "$got_seat_fk" && -n "$got_neon" ]] \
  || fail "Fill every field in the Investigation tab, then Submit"

[[ "$got_venues" == "$venue_count" ]] \
  || fail "Investigation venue count should match SELECT COUNT(*) FROM venues"
ok "venue count"

[[ "$got_hyd" == "$hyderabad_venue" ]] \
  || fail "Investigation Hyderabad venue should match SELECT name FROM venues WHERE city = 'Hyderabad'"
ok "Hyderabad venue"

[[ "$got_cust" == "$phone_customer" ]] \
  || fail "Investigation customer name should match customers.phone = 9876543210"
ok "customer by phone"

[[ "$got_cancel" == "$cancelled_count" ]] \
  || fail "Investigation cancelled count should match COUNT(*) on bookings WHERE status = 'cancelled'"
ok "cancelled bookings count"

[[ "$got_pk" == "id" ]] \
  || fail "Investigation: primary key on bookings is the id column (see \\d bookings or Schema PK)"
ok "bookings primary key"

[[ "$got_show_fk" == "shows" ]] \
  || fail "Investigation: bookings.show_id is a foreign key to shows"
ok "show_id foreign key"

[[ "$got_seat_fk" == "venues" ]] \
  || fail "Investigation: seats.venue_id is a foreign key to venues"
ok "venue_id foreign key"

[[ "$got_neon" == "$neon_runtime" ]] \
  || fail "Investigation Neon Express runtime should match movies.runtime_min for that title"
ok "Neon Express runtime"

if need_sql query.sql; then
  sql_mentions query.sql 'select' "a SELECT statement" || true
  sql_mentions query.sql 'from[[:space:]]+movies' "the movies table" || true
  # Orientation lab: no JOIN yet.
  if sql_text query.sql | grep -Eqi 'join[[:space:]]'; then
    fail "query.sql should stay on one table — no JOIN yet"
  else
    ok "query.sql has no JOIN"
  fi
  grade_rows query.sql ordered "all movies by title" <<'SQL' || true
SELECT id, title, runtime_min
FROM movies
ORDER BY title;
SQL
fi

pass "orientation Investigation and query.sql match"
