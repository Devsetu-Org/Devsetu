#!/usr/bin/env bash
# Grade filled OpenAPI values in the template (keys already provided).
set -u
ROOT="$(cd "$(dirname "$0")" && pwd)"
SPEC="$ROOT/travelbuddy/openapi.yaml"
MAIN="$ROOT/travelbuddy/main.py"
echo "PHASE wait"; echo "Waiting for resources… (runner ready)"
echo "PHASE preexec"; echo "Checking OpenAPI contract…"
[[ -f "$SPEC" ]] || { echo "FAIL openapi_present"; exit 1; }
echo "PASS openapi_present"
[[ -f "$MAIN" ]] || { echo "FAIL main_present"; exit 1; }
echo "PASS main_present"
echo "PHASE exec"; FAILED=0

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

if "fill_me" in low:
    fail("replace_all_FILL_ME")
else:
    ok("replace_all_FILL_ME")

if "openapi:" not in low:
    fail("openapi_version")
else:
    ok("openapi_version")

if re.search(r"(?m)^[ \t]*components[ \t]*:", text):
    fail("no_components_section")
else:
    ok("no_components_section")

required_paths = [
    ("/trips", ["get", "post"]),
    ("/trips/{trip_id}", ["get", "patch"]),
]

for path, methods in required_paths:
    pat = re.compile(r"(?m)^[ \t]*['\"]?" + re.escape(path) + r"['\"]?[ \t]*:")
    if not pat.search(text):
        fail(f"path_{path}")
    else:
        ok(f"path_{path}")
        m = pat.search(text)
        chunk = text[m.start(): m.start() + 4500]
        for method in methods:
            if not re.search(rf"(?m)^[ \t]*{method}[ \t]*:", chunk, re.I):
                fail(f"method_{path}_{method}")
            else:
                ok(f"method_{path}_{method}")

for needle, label in [
    ("location", "location_header"),
    ("requestbody", "request_bodies"),
    ('"201"', "status_201"),
    ('"200"', "status_200"),
    ('"404"', "status_404"),
    ('"422"', "status_422"),
]:
    if needle not in low and needle.strip('"') not in low:
        # allow 201: without quotes too
        bare = needle.strip('"')
        if bare not in low:
            fail(label)
        else:
            ok(label)
    else:
        ok(label)

# types filled as string for id/name / trip_id
if low.count("type: string") < 3 and low.count("type:string") < 3:
    fail("string_types")
else:
    ok("string_types")

if "required: [name]" not in low.replace(" ", "") and "required:[name]" not in low.replace(" ", ""):
    # also allow required:\n - name
    if not re.search(r"required:\s*\[\s*name\s*\]", text, re.I):
        fail("required_name")
    else:
        ok("required_name")
else:
    ok("required_name")

sys.exit(failed)
PY

echo "PHASE postexec"
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
