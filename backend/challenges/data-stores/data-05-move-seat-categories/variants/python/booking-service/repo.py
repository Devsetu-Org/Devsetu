import os
import time
import uuid
import db

LAB = os.environ.get("SHOWSPOT_LAB", "")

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
            cur.execute("SELECT seat_id FROM booking_seats WHERE booking_id=%s ORDER BY seat_id", (booking_id,))
            seats = [r[0] for r in cur.fetchall()]
        return {
            "id": row[0], "show_id": row[1], "customer_id": row[2], "status": row[3],
            "total_cents": row[4], "code": row[5],
            "hold_expires_at": row[6].isoformat() if row[6] else None,
            "seat_ids": seats,
        }
    finally:
        conn.close()

def create_booking(body):
    """Broken starter: inserts booking then seats without strong uniqueness / txn discipline for races."""
    bid = body.get("id") or f"b_{uuid.uuid4().hex[:10]}"
    show_id = body["show_id"]
    customer_id = body["customer_id"]
    seat_ids = body.get("seat_ids") or []
    total = int(body.get("total_cents", 0))
    status = body.get("status", "confirmed")
    hold_secs = body.get("hold_seconds")

    conn = db.get_conn() if LAB == "data-08" else db.connect()
    try:
        # data-08 broken: sleep while holding connection
        if LAB == "data-08":
            time.sleep(float(os.environ.get("HOLD_CONN_SECONDS", "1.5")))
        with conn:
            with conn.cursor() as cur:
                expires = None
                if hold_secs:
                    cur.execute("SELECT NOW() + (%s || ' seconds')::interval", (str(int(hold_secs)),))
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
        if LAB == "data-08":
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
                cur.execute("SELECT hold_expires_at, show_id, status FROM bookings WHERE id=%s FOR UPDATE", (booking_id,))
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
    if LAB == "data-10" and not idem_key:
        # Starter wrongly allows missing key until learner fixes — keep broken:
        pass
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
                # Broken example: lock whole shows table
                if LAB == "data-12":
                    cur.execute("LOCK TABLE shows IN ACCESS EXCLUSIVE MODE")
                cur.execute("UPDATE bookings SET status='cancelled' WHERE id=%s", (booking_id,))
                # Broken: forgets to free seats / refund
        return get_booking(booking_id)
    finally:
        conn.close()

def migrate_categories():
    # TODO(data-05): expand/migrate/contract — starter does a locking rewrite
    conn = db.connect()
    try:
        with conn:
            with conn.cursor() as cur:
                # Broken: single locking update of all rows
                cur.execute("UPDATE seats SET category = 'premium_recliner' WHERE category = 'recliner'")
        return {"ok": True, "mode": "naive_rewrite"}
    finally:
        conn.close()

def backfill_codes():
    # TODO(data-06): batch — starter does one giant update
    conn = db.connect()
    try:
        with conn:
            with conn.cursor() as cur:
                cur.execute("UPDATE bookings SET code = 'BK-' || id WHERE code IS NULL")
        return {"ok": True, "mode": "single_shot"}
    finally:
        conn.close()

def ensure_indexes():
    # TODO(data-07): add the real indexes (CONCURRENTLY outside txn)
    return {"ok": False, "error": "not_implemented"}
