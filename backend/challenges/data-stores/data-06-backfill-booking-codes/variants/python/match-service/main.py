import json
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
