import json
import os
from http.server import BaseHTTPRequestHandler, HTTPServer
import migrate
import repo

PORT = int(os.environ.get("MATCH_PORT", os.environ.get("PORT", "8080")))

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

    def do_GET(self):
        if self.path == "/health":
            return self._send(200, {"ok": True})
        if self.path.startswith("/innings/") and self.path.endswith("/total"):
            iid = self.path[len("/innings/") : -len("/total")]
            return self._send(200, {"innings_id": iid, "total_runs": repo.innings_total(iid)})
        self._send(404, {"error": "not_found"})

    def do_POST(self):
        length = int(self.headers.get("Content-Length", 0))
        raw = self.rfile.read(length) if length else b"{}"
        try:
            body = json.loads(raw.decode() or "{}")
        except json.JSONDecodeError:
            return self._send(400, {"error": "bad_json"})
        if self.path.startswith("/innings/") and self.path.endswith("/balls"):
            iid = self.path[len("/innings/") : -len("/balls")]
            try:
                repo.record_ball(
                    iid,
                    body.get("id") or body.get("ball_id"),
                    int(body["over_num"]),
                    int(body["ball_num"]),
                    int(body["runs"]),
                    bool(body.get("is_legal", True)),
                )
                return self._send(201, {"ok": True})
            except repo.Validation:
                return self._send(422, {"error": "validation"})
            except repo.Conflict:
                return self._send(409, {"error": "conflict"})
            except Exception:
                return self._send(500, {"error": "server"})
        self._send(404, {"error": "not_found"})

if __name__ == "__main__":
    migrate.migrate()
    HTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
