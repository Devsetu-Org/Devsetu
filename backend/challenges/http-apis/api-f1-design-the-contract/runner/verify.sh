#!/usr/bin/env bash
set -u
ROOT="$(cd "$(dirname "$0")" && pwd)"
SPEC="$ROOT/travelbuddy/openapi.yaml"
echo "PHASE wait"; echo "Waiting for resources… (runner ready)"
echo "PHASE preexec"; echo "Checking OpenAPI contract…"
[[ -f "$SPEC" ]] || { echo "FAIL openapi_present"; exit 1; }
echo "PASS openapi_present"
echo "PHASE exec"; FAILED=0
fail_case(){ echo "FAIL $1"; FAILED=1; }
pass_case(){ echo "PASS $1"; }

python3 - "$SPEC" <<'PY' || exit 1
import sys, re
from pathlib import Path
text = Path(sys.argv[1]).read_text()
low = text.lower()
failed = 0

def fail(msg):
    global failed
    print("FAIL", msg)
    failed = 1

def ok(msg):
    print("PASS", msg)

if "openapi:" not in low:
    fail("openapi_version")
else:
    ok("openapi_version")

# Lab asks for paths + inline request/response only — no components section.
if re.search(r"(?m)^[ \t]*components[ \t]*:", text):
    fail("no_components_section")
else:
    ok("no_components_section")

required_paths = [
    ("/trips", ["get", "post"]),
    ("/trips/{trip_id}", ["get", "patch", "delete"]),
    ("/trips/{trip_id}/stops", ["get", "post"]),
    ("/stops/{stop_id}", ["delete"]),
    ("/profile", ["get", "patch"]),
]

for path, methods in required_paths:
    pat = re.compile(r"(?m)^[ \t]*['\"]?" + re.escape(path) + r"['\"]?[ \t]*:")
    if not pat.search(text):
        fail(f"path_{path}")
    else:
        ok(f"path_{path}")
        m = pat.search(text)
        chunk = text[m.start(): m.start() + 3500]
        for method in methods:
            if not re.search(rf"(?m)^[ \t]*{method}[ \t]*:", chunk, re.I):
                fail(f"method_{path}_{method}")
            else:
                ok(f"method_{path}_{method}")

for needle, label in [
    ("location", "location_header"),
    ("requestbody", "request_bodies"),
    ("400", "status_400"),
    ("404", "status_404"),
    ("405", "status_405"),
    ("409", "status_409"),
    ("422", "status_422"),
]:
    if needle not in low:
        fail(label)
    else:
        ok(label)

# Inline JSON shapes under responses / requestBody (type: object somewhere in paths).
if "type: object" not in low and 'type: "object"' not in low and "type:object" not in low.replace(" ", ""):
    fail("inline_schemas")
else:
    ok("inline_schemas")

if "trip" not in low or "stop" not in low or ("profile" not in low and "display" not in low):
    fail("resource_fields")
else:
    ok("resource_fields")

sys.exit(failed)
PY

echo "PHASE postexec"
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
