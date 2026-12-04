import db

def ping():
    """Return a dict proving we can read from yards (e.g. {"ok": True, "service": "..."})."""
    conn = db.connect()
    try:
        # Broken: need a cursor + SELECT from app_meta (created by your migration).
        conn.execute("SELECT service FROM app_meta WHERE id = 1")
        return {"ok": False}
    finally:
        conn.close()
