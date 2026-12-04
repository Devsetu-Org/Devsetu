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
        if self.path == "/db/ping":
            try:
                return self._send(200, repo.ping())
            except Exception as e:
                return self._send(500, {"ok": False, "error": str(e)})
        self._send(404, {"error": "not_found"})

if __name__ == "__main__":
    migrate.migrate()
    HTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
