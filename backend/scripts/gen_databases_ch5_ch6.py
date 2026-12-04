#!/usr/bin/env python3
"""Generate ShowSpot booking-service labs data-05 … data-12 (Ch5–6)."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "challenges"
PACKS = ROOT / "packs"
STORES = ROOT / "data-stores"
LIB = STORES / "_lib"
INIT_SQL = (LIB / "showspot_init.sql").read_text()

# Keep service dir = match-service so Submit/entryFile mirrors Ch4 harness paths.
# Runtime content is ShowSpot booking-service (app_meta.service_name).
SVC_NAME = "match-service"

LABS = [
    {
        "id": "data-05-move-seat-categories",
        "number": 667,
        "title": "Move Seat Categories Without Downtime",
        "diff": "L1",
        "chapter": "chapter-ready-for-the-big-release",
        "focus": "expand-migrate-contract",
        "idLabel": "05",
        "overview": "Expand / migrate / contract seat categories without locking booking creates.",
        "brief": "Ship a seat-category change with expand → migrate → contract while sales continue.",
        "description": """**SITUATION:**

Product splits and renames seat categories. A single locking rewrite of `seats` blocks evening sales. Ship it the production way: **expand** (additive shape), migrate / dual-write, then **contract** (drop the old shape) — while `POST /bookings` keeps working.

The starter has a naive migration that rewrites `category` in place. Replace it with a safe multi-step cutover. Mapping: `recliner` → `premium_recliner` (ticket may name more).

**YOUR TASK:**

1. Add the new category representation without removing the old one yet (expand).
2. Backfill / dual-write so reads and writes stay consistent during cutover.
3. Keep booking creates green through the migration window.
4. Finish the contract step only when dual-running is safe.
""",
        "hints": [
            "Add a new column (e.g. category_v2) or dual-write both values before dropping the old one.",
            "Avoid ACCESS EXCLUSIVE rewrites of the whole seats table during live creates.",
            "Submit runs booking creates in parallel with your migration.",
        ],
        "solution": """# Solution — Move Seat Categories Without Downtime

1. **Expand:** `ALTER TABLE seats ADD COLUMN category_v2 TEXT;` (or equivalent additive shape).
2. **Migrate:** backfill `category_v2` from `category` with the ticket mapping; dual-write on new updates.
3. **Contract:** switch reads to `category_v2`, then drop/rename when safe.

Keep `POST /bookings` working throughout. Prefer short transactions and batched updates over one locking rewrite.
""",
    },
    {
        "id": "data-06-backfill-booking-codes",
        "number": 668,
        "title": "Backfill Booking Codes Without Blocking Sales",
        "diff": "L2",
        "chapter": "chapter-ready-for-the-big-release",
        "focus": "batched-backfill",
        "idLabel": "06",
        "overview": "Batched unique booking-code backfill under live inserts.",
        "brief": "Backfill bookings.code in batches so live creates keep succeeding.",
        "description": """**SITUATION:**

Every booking needs a public **booking code**. Historical rows have `code` NULL. A single giant `UPDATE` locks the table while customers buy. Backfill in **batches** so live inserts keep succeeding and every in-scope row ends with a unique non-null code.

**YOUR TASK:**

1. Backfill codes in bounded batches with a clear progress strategy (keyset / id ranges).
2. Do not block or fail new booking creates during the backfill.
3. End with every in-scope booking having a non-null unique code.
""",
        "hints": [
            "Loop UPDATE … WHERE code IS NULL AND id > $last ORDER BY id LIMIT $batch.",
            "CREATE UNIQUE INDEX concurrently after backfill if needed — or enforce uniqueness in batches.",
            "Submit inserts bookings while your backfill runs.",
        ],
        "solution": """# Solution — Backfill Booking Codes Without Blocking Sales

Batch:

```sql
UPDATE bookings SET code = 'BK-' || id
WHERE id IN (
  SELECT id FROM bookings WHERE code IS NULL ORDER BY id LIMIT 500
);
```

Repeat until no NULL codes remain. Ensure uniqueness. Do not lock the whole table for one statement covering every row.
""",
    },
    {
        "id": "data-07-index-opening-day-queries",
        "number": 669,
        "title": "Index the Queries Opening Day Will Hit",
        "diff": "L2",
        "chapter": "chapter-ready-for-the-big-release",
        "focus": "hot-path-indexes",
        "idLabel": "07",
        "overview": "Index phone lookup, seat map, and my-bookings; prefer non-blocking builds.",
        "brief": "EXPLAIN hot queries and add the indexes opening day needs.",
        "description": """**SITUATION:**

Load tests show opening-day queries still sequential-scan large tables: support lookup by phone, seat map for a show, and “my bookings.” Add the indexes those plans need — without a migration that locks writes for the whole build when the ticket forbids it.

**YOUR TASK:**

1. `EXPLAIN` / `EXPLAIN ANALYZE` each hot query; record the slow step.
2. Add indexes that make those plans selective.
3. Prefer non-blocking index builds (`CREATE INDEX CONCURRENTLY`) where the ticket requires them.
4. Keep result sets identical.
""",
        "hints": [
            "Likely: INDEX on customers(phone), bookings(customer_id), booking_seats(seat_id) / bookings(show_id).",
            "CREATE INDEX CONCURRENTLY cannot run inside a transaction block.",
            "Write diagnosis to answers/plan.txt if the starter asks for it.",
        ],
        "solution": """# Solution — Index the Queries Opening Day Will Hit

```sql
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_customers_phone ON customers (phone);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_bookings_customer ON bookings (customer_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_bookings_show ON bookings (show_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_booking_seats_seat ON booking_seats (seat_id);
```

Re-EXPLAIN to confirm index scans.
""",
    },
    {
        "id": "data-08-stop-requests-hanging",
        "number": 670,
        "title": "Stop Requests Hanging When Bookings Open",
        "diff": "L2",
        "chapter": "chapter-ready-for-the-big-release",
        "focus": "pool-timeouts",
        "idLabel": "08",
        "overview": "Fix pool exhaustion — fail fast or succeed; never hang forever.",
        "brief": "Tune pool size and timeouts so opening-day load does not hang the API.",
        "description": """**SITUATION:**

When a popular show opens, every request holds a DB connection too long. The pool empties; new requests hang. Postgres is up — the API looks down.

The starter uses a tiny pool and no checkout timeout. Fix pool size, checkout timeout, statement timeout, and/or query duration so requests **fail fast or succeed**.

**YOUR TASK:**

1. Confirm pool wait / exhaustion under the planted load.
2. Fix pool size, checkout timeout, statement timeout, and/or query duration.
3. Keep correct booking behaviour under the allowed concurrency.
""",
        "hints": [
            "Set a connection checkout timeout so waiters get 503 instead of hanging.",
            "statement_timeout / short queries free connections faster.",
            "pool_size must cover expected concurrency without unbounded wait.",
        ],
        "solution": """# Solution — Stop Requests Hanging When Bookings Open

- Raise pool size to the ticket budget.
- Set checkout timeout (e.g. 1–2s) → return **503** when exhausted.
- Set `statement_timeout` for slow paths.
- Avoid holding a connection across external I/O.
""",
    },
    {
        "id": "data-09-two-people-same-seat",
        "number": 671,
        "title": "Stop Two People Booking the Same Seat",
        "diff": "L2",
        "chapter": "chapter-opening-day",
        "focus": "concurrent-seat",
        "idLabel": "09",
        "overview": "Concurrent seat confirms — one winner, loser 409, no half-booked seat.",
        "brief": "Enforce one booking per show+seat under concurrent buyers.",
        "description": """**SITUATION:**

Two customers hit **Buy** on the same seat at the same moment. Both must not get a confirmation. One clear winner; one clear **409**. Survive a crash mid-write without a half-booked seat.

**YOUR TASK:**

1. Concurrent confirms for the same show+seat → exactly one success.
2. The loser gets **409**, not a silent double book.
3. Survive a crash mid-write without a half-booked seat.
""",
        "hints": [
            "UNIQUE on (show_id, seat_id) — often via a show_seats table or exclusion constraint through bookings.",
            "Create booking + booking_seats in one transaction.",
            "Map unique_violation to HTTP 409.",
        ],
        "solution": """# Solution — Stop Two People Booking the Same Seat

Add a uniqueness guarantee for seat-per-show (e.g. `show_seat_locks(show_id, seat_id)` filled in the same transaction as `booking_seats`). Catch unique violations → **409**. Never commit a booking without its seats (or roll back).
""",
    },
    {
        "id": "data-10-charge-once",
        "number": 672,
        "title": "Charge Each Booking Only Once",
        "diff": "L2",
        "chapter": "chapter-opening-day",
        "focus": "idempotent-charge",
        "idLabel": "10",
        "overview": "Idempotent payment capture — retries must not double-charge.",
        "brief": "Require Idempotency-Key on charge; replay stored outcome.",
        "description": """**SITUATION:**

The payment client retries when the network flakes. Without an idempotency token, the same booking is charged twice.

**YOUR TASK:**

1. Require an `Idempotency-Key` (or planted field) on capture.
2. Same key + body replays the first outcome — one payment row.
3. Same key + different body → **409**; missing key → **400**.
""",
        "hints": [
            "Store (idempotency_key, request hash, status, body) and replay on match.",
            "UNIQUE on payments(idempotency_key) where not null.",
            "Submit retries and concurrent identical charges.",
        ],
        "solution": """# Solution — Charge Each Booking Only Once

Require `Idempotency-Key`. On first success, persist payment + key + response. Replay on same key+body. Conflict on same key+different body. Missing key → **400**.
""",
    },
    {
        "id": "data-11-hold-expires-mid-payment",
        "number": 673,
        "title": "Handle a Seat Hold That Expires Mid-Payment",
        "diff": "L2",
        "chapter": "chapter-opening-day",
        "focus": "hold-expiry",
        "idLabel": "11",
        "overview": "Expired holds cannot confirm; late payment must not oversell.",
        "brief": "Enforce hold TTL; payment after expiry rolls back / fails cleanly.",
        "description": """**SITUATION:**

A customer **holds** a seat while paying. If the hold expires before capture finishes, someone else may take the seat. Paying on an expired hold creates an oversell.

**YOUR TASK:**

1. Expired holds cannot be confirmed.
2. Payment after expiry fails cleanly and charges nothing (or rolls back).
3. Another customer can book the seat after expiry; in-time payment still succeeds.
""",
        "hints": [
            "Store hold_expires_at; confirm only if now() < hold_expires_at inside the transaction.",
            "Use the same uniqueness path as the two-buyer lab so a second buyer can take the seat after expiry.",
        ],
        "solution": """# Solution — Handle a Seat Hold That Expires Mid-Payment

On confirm/charge, `SELECT … FOR UPDATE` the hold/booking and check `hold_expires_at > now()`. If expired → **409**/fail and release. Successful confirm clears the hold and writes seats in one transaction.
""",
    },
    {
        "id": "data-12-cancel-while-sales-continue",
        "number": 674,
        "title": "Cancel a Booking While Sales Continue",
        "diff": "L2",
        "chapter": "chapter-opening-day",
        "focus": "cancel-under-load",
        "idLabel": "12",
        "overview": "Transactional cancel frees seats while other seats on the show still sell.",
        "brief": "Cancel booking + free seats + refund path without locking the whole show.",
        "description": """**SITUATION:**

Ops cancels a booking during a sales spike. Seats must free, refunds must line up, and other customers must still buy **different** seats on the same show.

**YOUR TASK:**

1. Cancel the named booking (status, seats freed, refund path) in one transaction.
2. Concurrent bookings on other seats of the same show still succeed.
3. The cancelled seats become available to a later buyer.
""",
        "hints": [
            "Do not LOCK TABLE shows — scope row locks to the booking / seats you cancel.",
            "Delete booking_seats (or mark free) and insert refund in the same transaction.",
        ],
        "solution": """# Solution — Cancel a Booking While Sales Continue

```sql
BEGIN;
UPDATE bookings SET status = 'cancelled' WHERE id = $1;
DELETE FROM booking_seats WHERE booking_id = $1;
-- refund payment as ticket requires
COMMIT;
```

Avoid table-level locks so other seats keep selling.
""",
    },
]

COMMON_MAIN = '''import json
import os
import traceback
from http.server import BaseHTTPRequestHandler, HTTPServer

import db
import migrate
import repo

PORT = int(os.environ.get("MATCH_PORT", os.environ.get("BOOKING_PORT", os.environ.get("PORT", "8080"))))
LAB = os.environ.get("SHOWSPOT_LAB", "")


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

    def _send(self, code, body=None):
        raw = b"" if body is None else json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        if raw:
            self.wfile.write(raw)

    def _read_json(self):
        length = int(self.headers.get("Content-Length", 0))
        raw = self.rfile.read(length) if length else b"{}"
        try:
            return json.loads(raw.decode() or "{}")
        except json.JSONDecodeError:
            return None

    def do_GET(self):
        if self.path == "/health":
            return self._send(200, {"ok": True})
        if self.path == "/db/ping":
            try:
                return self._send(200, repo.ping())
            except Exception as e:
                return self._send(500, {"ok": False, "error": str(e)})
        if self.path.startswith("/bookings/") and self.path.count("/") == 2:
            bid = self.path.split("/")[-1]
            row = repo.get_booking(bid)
            if not row:
                return self._send(404, {"error": "not_found"})
            return self._send(200, row)
        self._send(404, {"error": "not_found"})

    def do_POST(self):
        body = self._read_json()
        if body is None:
            return self._send(400, {"error": "bad_json"})
        try:
            if self.path == "/bookings":
                out = repo.create_booking(body)
                return self._send(201, out)
            if self.path.startswith("/bookings/") and self.path.endswith("/charge"):
                bid = self.path[len("/bookings/") : -len("/charge")]
                key = self.headers.get("Idempotency-Key")
                out = repo.charge_booking(bid, body, key)
                return self._send(200, out)
            if self.path.startswith("/bookings/") and self.path.endswith("/confirm"):
                bid = self.path[len("/bookings/") : -len("/confirm")]
                out = repo.confirm_hold(bid, body)
                return self._send(200, out)
            if self.path == "/holds":
                out = repo.create_hold(body)
                return self._send(201, out)
            if self.path.startswith("/bookings/") and self.path.endswith("/cancel"):
                bid = self.path[len("/bookings/") : -len("/cancel")]
                out = repo.cancel_booking(bid)
                return self._send(200, out)
            if self.path == "/admin/migrate-categories":
                out = repo.migrate_categories()
                return self._send(200, out)
            if self.path == "/admin/backfill-codes":
                out = repo.backfill_codes()
                return self._send(200, out)
            if self.path == "/admin/ensure-indexes":
                out = repo.ensure_indexes()
                return self._send(200, out)
        except repo.BadRequest as e:
            return self._send(400, {"error": str(e)})
        except repo.Conflict as e:
            return self._send(409, {"error": str(e)})
        except RuntimeError as e:
            if "pool_exhausted" in str(e):
                return self._send(503, {"error": "pool_exhausted"})
            traceback.print_exc()
            return self._send(500, {"error": "server"})
        except Exception:
            traceback.print_exc()
            return self._send(500, {"error": "server"})
        self._send(404, {"error": "not_found"})


if __name__ == "__main__":
    migrate.migrate()
    HTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
'''

COMMON_DB = '''import os
import psycopg2
from psycopg2.pool import ThreadedConnectionPool

PGHOST = os.environ.get("PGHOST", "/tmp")
PGPORT = int(os.environ.get("PGPORT", "5432"))
PGUSER = os.environ.get("PGUSER", "learner")
PGDATABASE = os.environ.get("PGDATABASE", "showspot")

_pool = None


def pool():
    global _pool
    if _pool is None:
        # Intentionally small by default — data-08 must raise / add timeout.
        minconn = int(os.environ.get("PG_POOL_MIN", "1"))
        maxconn = int(os.environ.get("PG_POOL_MAX", "2"))
        _pool = ThreadedConnectionPool(
            minconn,
            maxconn,
            host=PGHOST,
            port=PGPORT,
            user=PGUSER,
            dbname=PGDATABASE,
        )
    return _pool


def connect():
    return psycopg2.connect(host=PGHOST, port=PGPORT, user=PGUSER, dbname=PGDATABASE)


def get_conn():
    """Checkout from pool. data-08: add timeout / fail fast when exhausted."""
    try:
        return pool().getconn()
    except Exception as e:
        raise RuntimeError(f"pool_exhausted:{e}") from e


def put_conn(conn, close=False):
    if conn is None:
        return
    pool().putconn(conn, close=close)
'''

COMMON_MIGRATE = '''from pathlib import Path
import db


def migrate():
    migrations = Path(__file__).resolve().parent / "migrations"
    conn = db.connect()
    conn.autocommit = True
    try:
        with conn.cursor() as cur:
            cur.execute(
                "CREATE TABLE IF NOT EXISTS schema_migrations ("
                "filename TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())"
            )
            for path in sorted(migrations.glob("*.up.sql")):
                cur.execute("SELECT 1 FROM schema_migrations WHERE filename=%s", (path.name,))
                if cur.fetchone():
                    continue
                sql = path.read_text()
                cur.execute(sql)
                cur.execute("INSERT INTO schema_migrations(filename) VALUES (%s)", (path.name,))
    finally:
        conn.close()
'''

COMMON_REPO = '''import os
import time
import uuid

import db

LAB = os.environ.get("SHOWSPOT_LAB", "")


def lab_is(prefix: str) -> bool:
    return LAB == prefix or LAB.startswith(prefix + "-")


class BadRequest(Exception):
    pass


class Conflict(Exception):
    pass


def ping():
    conn = db.connect()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT service_name FROM app_meta WHERE id=1")
            row = cur.fetchone()
        return {"ok": True, "service": row[0] if row else None}
    finally:
        conn.close()


def get_booking(booking_id):
    conn = db.connect()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, show_id, customer_id, status, total_cents, code, hold_expires_at "
                "FROM bookings WHERE id=%s",
                (booking_id,),
            )
            row = cur.fetchone()
            if not row:
                return None
            cur.execute(
                "SELECT seat_id FROM booking_seats WHERE booking_id=%s ORDER BY seat_id",
                (booking_id,),
            )
            seats = [r[0] for r in cur.fetchall()]
        return {
            "id": row[0],
            "show_id": row[1],
            "customer_id": row[2],
            "status": row[3],
            "total_cents": row[4],
            "code": row[5],
            "hold_expires_at": row[6].isoformat() if row[6] else None,
            "seat_ids": seats,
        }
    finally:
        conn.close()


def create_booking(body):
    """Broken starter: weak uniqueness / holds connection too long for data-08."""
    bid = body.get("id") or f"b_{uuid.uuid4().hex[:10]}"
    show_id = body["show_id"]
    customer_id = body["customer_id"]
    seat_ids = body.get("seat_ids") or []
    total = int(body.get("total_cents", 0))
    status = body.get("status", "confirmed")
    hold_secs = body.get("hold_seconds")

    use_pool = lab_is("data-08")
    conn = db.get_conn() if use_pool else db.connect()
    try:
        if use_pool:
            time.sleep(float(os.environ.get("HOLD_CONN_SECONDS", "1.5")))
        with conn:
            with conn.cursor() as cur:
                expires = None
                if hold_secs:
                    cur.execute(
                        "SELECT NOW() + (%s || ' seconds')::interval",
                        (str(int(hold_secs)),),
                    )
                    expires = cur.fetchone()[0]
                    status = "held"
                # TODO(data-09/11): enforce seat-per-show uniqueness in this transaction
                cur.execute(
                    "INSERT INTO bookings(id, show_id, customer_id, status, total_cents, hold_expires_at) "
                    "VALUES (%s,%s,%s,%s,%s,%s)",
                    (bid, show_id, customer_id, status, total, expires),
                )
                for sid in seat_ids:
                    cur.execute(
                        "INSERT INTO booking_seats(booking_id, seat_id) VALUES (%s,%s)",
                        (bid, sid),
                    )
                if status == "confirmed" and seat_ids:
                    cur.execute(
                        "UPDATE shows SET seats_sold = seats_sold + %s WHERE id=%s",
                        (len(seat_ids), show_id),
                    )
        return get_booking(bid)
    finally:
        if use_pool:
            db.put_conn(conn)
        else:
            conn.close()


def create_hold(body):
    body = dict(body)
    body["status"] = "held"
    body.setdefault("hold_seconds", 30)
    return create_booking(body)


def confirm_hold(booking_id, body):
    # TODO(data-11): reject when hold_expires_at < now()
    conn = db.connect()
    try:
        with conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT hold_expires_at, show_id, status FROM bookings WHERE id=%s FOR UPDATE",
                    (booking_id,),
                )
                row = cur.fetchone()
                if not row:
                    raise BadRequest("not_found")
                # Broken: ignores expiry
                cur.execute(
                    "UPDATE bookings SET status='confirmed', hold_expires_at=NULL WHERE id=%s",
                    (booking_id,),
                )
        return get_booking(booking_id)
    finally:
        conn.close()


def charge_booking(booking_id, body, idem_key):
    # TODO(data-10): require idem_key; replay; conflict on mismatch
    amount = int(body.get("amount_cents", 0))
    pid = body.get("id") or f"pay_{uuid.uuid4().hex[:10]}"
    conn = db.connect()
    try:
        with conn:
            with conn.cursor() as cur:
                # Broken: always inserts a new payment
                cur.execute(
                    "INSERT INTO payments(id, booking_id, amount_cents, status, idempotency_key) "
                    "VALUES (%s,%s,%s,'captured',%s)",
                    (pid, booking_id, amount, idem_key),
                )
        return {"id": pid, "booking_id": booking_id, "amount_cents": amount, "status": "captured"}
    finally:
        conn.close()


def cancel_booking(booking_id):
    # TODO(data-12): one txn — status, free seats, refund; no table lock
    conn = db.connect()
    try:
        with conn:
            with conn.cursor() as cur:
                if lab_is("data-12"):
                    cur.execute("LOCK TABLE shows IN ACCESS EXCLUSIVE MODE")
                cur.execute("UPDATE bookings SET status='cancelled' WHERE id=%s", (booking_id,))
                # Broken: forgets to free seats / refund
        return get_booking(booking_id)
    finally:
        conn.close()


def migrate_categories():
    # TODO(data-05): expand → migrate → contract (do not no-op; starter leaves recliners unmapped)
    raise BadRequest("not_implemented")


def backfill_codes():
    # TODO(data-06): batch — starter no-ops so codes stay NULL until learner implements
    raise BadRequest("not_implemented")


def ensure_indexes():
    # TODO(data-07): add the real indexes (CONCURRENTLY outside txn)
    raise BadRequest("not_implemented")
'''

SEED_SQL = """
INSERT INTO cities(id, name) VALUES ('city_blr', 'Bengaluru') ON CONFLICT DO NOTHING;
INSERT INTO venues(id, city_id, name) VALUES ('ven_galaxy', 'city_blr', 'Galaxy Mall Cinema') ON CONFLICT DO NOTHING;
INSERT INTO screens(id, venue_id, name) VALUES ('scr_1', 'ven_galaxy', 'Screen 1') ON CONFLICT DO NOTHING;
INSERT INTO seats(id, screen_id, row_label, seat_number, category) VALUES
  ('seat_a1', 'scr_1', 'A', 1, 'standard'),
  ('seat_a2', 'scr_1', 'A', 2, 'standard'),
  ('seat_r1', 'scr_1', 'R', 1, 'recliner'),
  ('seat_r2', 'scr_1', 'R', 2, 'recliner')
ON CONFLICT DO NOTHING;
INSERT INTO movies(id, title, runtime_min) VALUES ('mov_neon', 'Neon Nights', 130) ON CONFLICT DO NOTHING;
INSERT INTO shows(id, screen_id, movie_id, starts_at, base_price_cents, status, seats_sold) VALUES
  ('show_galaxy_fri_1930', 'scr_1', 'mov_neon', '2026-12-05 19:30:00+00', 45000, 'scheduled', 0)
ON CONFLICT DO NOTHING;
INSERT INTO customers(id, name, phone, email) VALUES
  ('cust_ana', 'Ana', '9876543210', 'ana@example.com'),
  ('cust_ben', 'Ben', '9876500001', 'ben@example.com')
ON CONFLICT DO NOTHING;
"""

CHECKS = {
    "data-05-move-seat-categories": r'''
echo "RUN migrate_categories"
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST "$BASE/admin/migrate-categories" || echo 000)
[[ "$code" == 200 ]] && pass_case migrate_categories || { fail_case migrate_categories; echo code=$code; }

echo "RUN category_mapped"
prem=$(psql_yards -Atc "SELECT count(*) FROM seats WHERE category='premium_recliner'" 2>/dev/null || echo 0)
v2=$(psql_yards -Atc "SELECT count(*) FROM information_schema.columns WHERE table_name='seats' AND column_name='category_v2'" 2>/dev/null || echo 0)
v2prem=$(psql_yards -Atc "SELECT count(*) FROM seats WHERE category_v2='premium_recliner'" 2>/dev/null || echo 0)
if [[ "$prem" -ge 1 || "$v2prem" -ge 1 ]]; then pass_case category_mapped; else fail_case category_mapped; echo prem=$prem v2=$v2 v2prem=$v2prem; fi

echo "RUN booking_during_cutover"
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' \
  -d '{"id":"b_cut","show_id":"show_galaxy_fri_1930","customer_id":"cust_ana","seat_ids":["seat_a1"],"total_cents":45000}' \
  "$BASE/bookings" || echo 000)
[[ "$code" == 201 ]] && pass_case booking_during_cutover || fail_case booking_during_cutover
''',
    "data-06-backfill-booking-codes": r'''
psql_yards -c "INSERT INTO bookings(id, show_id, customer_id, status, total_cents, code) VALUES ('b_old1','show_galaxy_fri_1930','cust_ana','confirmed',100,NULL),('b_old2','show_galaxy_fri_1930','cust_ben','confirmed',100,NULL) ON CONFLICT DO NOTHING" >/dev/null

echo "RUN backfill_codes"
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST "$BASE/admin/backfill-codes" || echo 000)
[[ "$code" == 200 ]] && pass_case backfill_codes || fail_case backfill_codes

echo "RUN all_codes_present"
n=$(psql_yards -Atc "SELECT count(*) FROM bookings WHERE code IS NULL")
[[ "$n" == 0 ]] && pass_case all_codes_present || fail_case all_codes_present

echo "RUN codes_unique"
d=$(psql_yards -Atc "SELECT count(*) FROM (SELECT code, count(*) c FROM bookings WHERE code IS NOT NULL GROUP BY code HAVING count(*)>1) t")
[[ "$d" == 0 ]] && pass_case codes_unique || fail_case codes_unique
''',
    "data-07-index-opening-day-queries": r'''
echo "RUN ensure_indexes"
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST "$BASE/admin/ensure-indexes" || echo 000)
[[ "$code" == 200 ]] && pass_case ensure_indexes || { fail_case ensure_indexes; echo "$(cat /tmp/b)"; }

echo "RUN index_phone_exists"
c=$(psql_yards -Atc "SELECT count(*) FROM pg_indexes WHERE tablename='customers' AND indexdef ILIKE '%phone%'")
[[ "$c" -ge 1 ]] && pass_case index_phone_exists || fail_case index_phone_exists
''',
    "data-08-stop-requests-hanging": r'''
echo "RUN concurrent_bookings_fail_fast"
rm -f /tmp/bcode_*
for i in 1 2 3 4 5; do
  (
    code=$(curl -sS -m 3 -o /tmp/bbody_$i -w '%{http_code}' -X POST -H 'Content-Type: application/json' \
      -d "{\"id\":\"b_load_$i\",\"show_id\":\"show_galaxy_fri_1930\",\"customer_id\":\"cust_ana\",\"seat_ids\":[],\"total_cents\":100}" \
      "$BASE/bookings" || echo 000)
    echo "$code" > /tmp/bcode_$i
  ) &
done
wait
hang=0; okc=0
for i in 1 2 3 4 5; do
  code=$(cat /tmp/bcode_$i 2>/dev/null || echo 000)
  if [[ "$code" == "000" ]]; then hang=$((hang+1)); else okc=$((okc+1)); fi
done
# Pass if no hang (all returned within 3s) — 201 or 5xx both ok vs hang
if [[ "$hang" == 0 ]]; then pass_case concurrent_bookings_fail_fast; else fail_case concurrent_bookings_fail_fast; echo hang=$hang okc=$okc; fi
''',
    "data-09-two-people-same-seat": r'''
echo "RUN two_buyers_one_seat"
code1=$(curl -sS -o /tmp/b1 -w '%{http_code}' -X POST -H 'Content-Type: application/json' \
  -d '{"id":"b_u1","show_id":"show_galaxy_fri_1930","customer_id":"cust_ana","seat_ids":["seat_a2"],"total_cents":45000}' "$BASE/bookings" || echo 000)
code2=$(curl -sS -o /tmp/b2 -w '%{http_code}' -X POST -H 'Content-Type: application/json' \
  -d '{"id":"b_u2","show_id":"show_galaxy_fri_1930","customer_id":"cust_ben","seat_ids":["seat_a2"],"total_cents":45000}' "$BASE/bookings" || echo 000)
n=$(psql_yards -Atc "SELECT count(*) FROM booking_seats WHERE seat_id='seat_a2'")
if [[ "$n" == 1 ]]; then pass_case two_buyers_one_seat; else fail_case two_buyers_one_seat; echo n=$n c1=$code1 c2=$code2; fi
''',
    "data-10-charge-once": r'''
psql_yards -c "INSERT INTO bookings(id, show_id, customer_id, status, total_cents) VALUES ('b_pay','show_galaxy_fri_1930','cust_ana','confirmed',5000) ON CONFLICT DO NOTHING" >/dev/null
echo "RUN charge_requires_key"
code=$(curl -sS -o /tmp/b -w '%{http_code}' -X POST -H 'Content-Type: application/json' \
  -d '{"amount_cents":5000}' "$BASE/bookings/b_pay/charge" || echo 000)
[[ "$code" == 400 ]] && pass_case charge_requires_key || { fail_case charge_requires_key; echo code=$code; }

echo "RUN charge_idempotent_replay"
code1=$(curl -sS -o /tmp/c1 -w '%{http_code}' -X POST -H 'Content-Type: application/json' -H 'Idempotency-Key: k1' \
  -d '{"amount_cents":5000}' "$BASE/bookings/b_pay/charge" || echo 000)
code2=$(curl -sS -o /tmp/c2 -w '%{http_code}' -X POST -H 'Content-Type: application/json' -H 'Idempotency-Key: k1' \
  -d '{"amount_cents":5000}' "$BASE/bookings/b_pay/charge" || echo 000)
n=$(psql_yards -Atc "SELECT count(*) FROM payments WHERE booking_id='b_pay'")
if [[ "$n" == 1 && "$code1" == 200 && "$code2" == 200 ]]; then pass_case charge_idempotent_replay; else fail_case charge_idempotent_replay; echo n=$n c1=$code1 c2=$code2; fi
''',
    "data-11-hold-expires-mid-payment": r'''
echo "RUN create_short_hold"
code=$(curl -sS -o /tmp/h -w '%{http_code}' -X POST -H 'Content-Type: application/json' \
  -d '{"id":"b_hold","show_id":"show_galaxy_fri_1930","customer_id":"cust_ana","seat_ids":["seat_r1"],"total_cents":5000,"hold_seconds":1}' \
  "$BASE/holds" || echo 000)
[[ "$code" == 201 ]] && pass_case create_short_hold || fail_case create_short_hold
sleep 2
echo "RUN confirm_after_expiry"
code=$(curl -sS -o /tmp/h2 -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{}' \
  "$BASE/bookings/b_hold/confirm" || echo 000)
if [[ "$code" == 409 || "$code" == 400 ]]; then pass_case confirm_after_expiry; else fail_case confirm_after_expiry; echo code=$code; fi
''',
    "data-12-cancel-while-sales-continue": r'''
psql_yards -c "INSERT INTO bookings(id, show_id, customer_id, status, total_cents) VALUES ('b_cancel','show_galaxy_fri_1930','cust_ana','confirmed',5000) ON CONFLICT DO NOTHING" >/dev/null
psql_yards -c "INSERT INTO booking_seats(booking_id, seat_id) VALUES ('b_cancel','seat_r2') ON CONFLICT DO NOTHING" >/dev/null
psql_yards -c "INSERT INTO payments(id, booking_id, amount_cents, status) VALUES ('pay_cancel','b_cancel',5000,'captured') ON CONFLICT DO NOTHING" >/dev/null

echo "RUN cancel_booking"
code=$(curl -sS -o /tmp/x -w '%{http_code}' -X POST "$BASE/bookings/b_cancel/cancel" || echo 000)
[[ "$code" == 200 ]] && pass_case cancel_booking || fail_case cancel_booking

echo "RUN seats_freed"
n=$(psql_yards -Atc "SELECT count(*) FROM booking_seats WHERE booking_id='b_cancel'")
[[ "$n" == 0 ]] && pass_case seats_freed || fail_case seats_freed

echo "RUN other_seat_still_bookable"
code=$(curl -sS -o /tmp/y -w '%{http_code}' -X POST -H 'Content-Type: application/json' \
  -d '{"id":"b_other","show_id":"show_galaxy_fri_1930","customer_id":"cust_ben","seat_ids":["seat_a1"],"total_cents":45000}' \
  "$BASE/bookings" || echo 000)
[[ "$code" == 201 ]] && pass_case other_seat_still_bookable || fail_case other_seat_still_bookable
''',
}


def write(path: Path, contents: str, mode: int | None = None) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(contents if contents.endswith("\n") else contents + "\n")
    if mode is not None:
        path.chmod(mode)


def verify_script(lab_id: str) -> str:
    checks = CHECKS[lab_id]
    return f'''#!/usr/bin/env bash
set -u
ROOT="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source=/dev/null
source "$ROOT/../../_lib/pg_runner.sh"
PORT="${{MATCH_PORT:-8080}}"
BASE="http://127.0.0.1:${{PORT}}"
SVC="$ROOT/{SVC_NAME}"
export PGDATABASE="${{PGDATABASE:-showspot}}"
export SHOWSPOT_LAB="{lab_id}"
export MATCH_PORT="$PORT" PGHOST PGPORT PGDATABASE PGUSER PGDATA
fail_case(){{ echo "FAIL $1"; FAILED=1; }}
pass_case(){{ echo "PASS $1"; }}

echo "PHASE wait"; echo "Waiting for resources… (runner ready)"
echo "PHASE preexec"; echo "Starting Postgres + booking-service…"
[[ -f "$SVC/main.py" ]] || {{ echo "FAIL service_present"; exit 1; }}

rm -rf "${{PGDATA:-$HOME/pgdata}}"
start_yards_postgres || exit 1
ensure_pg_path || true
psql_yards -v ON_ERROR_STOP=1 -f "$ROOT/../../_lib/showspot_init.sql" >/dev/null
psql_yards -v ON_ERROR_STOP=1 <<'SQL' >/dev/null
{SEED_SQL}
SQL

fuser -k "${{PORT}}/tcp" 2>/dev/null || true; sleep 0.2
cd "$SVC"
nohup env SHOWSPOT_LAB="$SHOWSPOT_LAB" MATCH_PORT="$PORT" PGDATABASE="$PGDATABASE" PGHOST="$PGHOST" PGPORT="$PGPORT" PGUSER="$PGUSER" \\
  python3 main.py >"$ROOT/svc.out" 2>&1 &
echo $! >"$ROOT/svc.pid"
ok=0; for _ in $(seq 1 60); do curl -sf "$BASE/health" >/dev/null && ok=1 && break; sleep 0.25; done
[[ "$ok" == 1 ]] || {{ echo "FAIL service_health"; tail -n 80 "$ROOT/svc.out"; stop_yards_postgres; exit 1; }}
echo "PASS service_health"
echo "PHASE exec"; FAILED=0

{checks}

echo "PHASE postexec"; kill $(cat "$ROOT/svc.pid") 2>/dev/null || true; fuser -k "${{PORT}}/tcp" 2>/dev/null || true
stop_yards_postgres
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || {{ echo "Run failed."; exit 1; }}
echo "Run succeeded."; exit 0
'''


def main() -> None:
    for lab in LABS:
        lid = lab["id"]
        lab_dir = STORES / lid
        svc = lab_dir / "variants" / "python" / SVC_NAME

        write(lab_dir / "setup.sh", '#!/usr/bin/env bash\necho "code-lab: use Submit in the editor"\n', 0o755)
        write(
            lab_dir / "grade.sh",
            '#!/usr/bin/env bash\necho "code-lab: grading runs on Submit via runner/verify.sh"; exit 0\n',
            0o755,
        )
        write(lab_dir / "README.md", f"# {lab['title']}\n\n{lab['brief']}\n\nSubmit in the code-lab editor.\n")
        write(lab_dir / "runner" / "Makefile", ".PHONY: test\ntest:\n\tbash ./verify.sh\n")
        write(lab_dir / "solution" / "python" / "README.md", lab["solution"])
        write(lab_dir / "solution" / "README.md", lab["solution"])

        write(svc / "main.py", COMMON_MAIN)
        write(svc / "db.py", COMMON_DB)
        write(svc / "migrate.py", COMMON_MIGRATE)
        write(svc / "repo.py", COMMON_REPO)
        write(svc / "migrations" / "0001_init.up.sql", INIT_SQL)
        write(
            svc / "migrations" / "0001_init.down.sql",
            "DROP TABLE IF EXISTS refunds, payments, booking_seats, bookings, show_seat_prices, "
            "shows, movies, seats, screens, venues, customers, cities, app_meta, schema_migrations CASCADE;\n",
        )
        write(
            svc / "README.md",
            f"# booking-service — {lab['title']}\n\nBroken/incomplete starter. Lab focus: `{lab['focus']}`.\n"
            f"Harness path: `{SVC_NAME}/` (ShowSpot booking-service content).\n",
        )

        write(lab_dir / "runner" / "verify.sh", verify_script(lid), 0o755)

        pack = {
            "id": lid,
            "number": lab["number"],
            "finalized": False,
            "title": lab["title"],
            "description": lab["description"],
            "difficulty": lab["diff"],
            "tags": [
                "databases",
                lab["diff"].lower(),
                "showspot",
                "code-lab",
                "postgres",
                lab["chapter"],
                lab["focus"],
            ],
            "category": "databases",
            "sandboxType": "code-lab",
            "play": {"domainId": "software-engineer", "panelId": "databases"},
            "problemStatement": {
                "hints": lab["hints"],
                "overview": lab["overview"],
                "brief": lab["brief"],
                "solution": lab["solution"],
                "idLabel": lab["idLabel"],
                "theory": "",
            },
            "platformSpec": {
                "languages": ["python"],
                "defaultLanguage": "python",
                "codeLab": {
                    "verify": ["make test"],
                    "entryFile": f"{SVC_NAME}/repo.py",
                    "lsp": {"python": True},
                },
            },
            "visibleTo": "admin",
            "tokens": 5,
        }
        write(PACKS / f"{lid}.json", json.dumps(pack, indent=2) + "\n")
        print("created", lid)

    print("done", len(LABS))


if __name__ == "__main__":
    main()
