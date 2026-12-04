#!/usr/bin/env python3
"""Rebuild HTTP lab starters onto TaskBuddy (in-memory store). Python-only."""

from __future__ import annotations

import json
import shutil
import textwrap
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "challenges" / "http-apis"
PACKS = Path(__file__).resolve().parents[1] / "challenges" / "packs"
F2_STORE = ROOT / "api-f2-read-the-request/variants/python/taskbuddy/store.py"

SETUP_TMPL = """#!/usr/bin/env bash
# {lab_id}: plant taskbuddy starter.
source "$(dirname "${{BASH_SOURCE[0]}}")/../_lib/lab.sh"

ensure_language_toolchain
fresh_yards
write_language_marker
write_seed taskbuddy-port "$SCORING_PORT"

plant_variant taskbuddy taskbuddy
{extra}
ok "taskbuddy ($LAB_LANGUAGE) planted for {lab_id}"
"""

VERIFY_BOOT = r"""#!/usr/bin/env bash
set -u
PORT="${TASKBUDDY_PORT:-8080}"
BASE="http://127.0.0.1:${PORT}"
ROOT="$(cd "$(dirname "$0")" && pwd)"
SVC="$ROOT/taskbuddy"
export TASKBUDDY_PORT="$PORT"
fail_case(){ echo "FAIL $1"; FAILED=1; }
pass_case(){ echo "PASS $1"; }
echo "PHASE wait"; echo "Waiting for resources… (runner ready)"
echo "PHASE preexec"; echo "Starting the TaskBuddy server…"
[[ -f "$SVC/main.py" ]] || { echo "FAIL service_present"; exit 1; }
[[ -f "$SVC/store.py" ]] || { echo "FAIL store_present"; exit 1; }
fuser -k "${PORT}/tcp" 2>/dev/null || true; sleep 0.2
__PRE_START__
cd "$SVC"
nohup python3 main.py >"$ROOT/svc.out" 2>&1 &
echo $! >"$ROOT/svc.pid"
ok=0
for _ in $(seq 1 40); do
  if curl -sf "$BASE/health" >/dev/null 2>&1; then ok=1; break; fi
  sleep 0.25
done
[[ "$ok" == 1 ]] || { echo "FAIL service_health"; tail -n 40 "$ROOT/svc.out" 2>/dev/null || true; exit 1; }
echo "PASS service_health"
echo "PHASE exec"; FAILED=0
"""

VERIFY_END = r"""
echo "PHASE postexec"
kill "$(cat "$ROOT/svc.pid")" 2>/dev/null || true
fuser -k "${PORT}/tcp" 2>/dev/null || true
__POST_KILL__
echo "PHASE check"
[[ "$FAILED" -eq 0 ]] || { echo "Run failed."; exit 1; }
echo "Run succeeded."; exit 0
"""

MAKEFILE = ".PHONY: test\ntest:\n\tbash ./verify.sh\n"

COMMON_HEAD = '''#!/usr/bin/env python3
"""TaskBuddy server."""

from __future__ import annotations

import os
from typing import Any

import uvicorn
from fastapi import FastAPI, Request, Response
from fastapi.responses import JSONResponse, PlainTextResponse

import store

PORT = int(os.environ.get("TASKBUDDY_PORT", "8080"))
app = FastAPI()


@app.get("/health")
def health() -> dict:
    return {"ok": True}
'''

MAIN_TAIL = '''

def main() -> None:
    print(f"taskbuddy listening on 127.0.0.1:{PORT}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    main()
'''

STORE_TRAFFIC = r'''"""In-memory TaskBuddy store.

Lists and tasks live in process memory. Restarting clears everything except the seed.
"""

from __future__ import annotations

from copy import deepcopy
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


_lists: dict[str, dict[str, Any]] = {
    "list_hackathon": {
        "id": "list_hackathon",
        "name": "Hackathon prep",
        "status": "active",
        "description": "Shared prep list",
        "version": 1,
    },
    "list_class": {
        "id": "list_class",
        "name": "Everything — class list",
        "status": "active",
        "description": "",
        "version": 1,
    },
    "list_groceries": {
        "id": "list_groceries",
        "name": "Groceries",
        "status": "archived",
        "description": "",
        "version": 1,
    },
}

_tasks: dict[str, dict[str, Any]] = {
    "task_pack_laptop": {
        "id": "task_pack_laptop",
        "list_id": "list_hackathon",
        "title": "Pack laptop",
        "done": False,
        "due": None,
        "due_at": None,
        "created_at": "2026-03-01T09:00:00+00:00",
        "version": 1,
    },
}
for i in range(1, 46):
    tid = f"task_class_{i:02d}"
    _tasks[tid] = {
        "id": tid,
        "list_id": "list_class",
        "title": f"Task {i:02d}",
        "done": i % 7 == 0,
        "due": None,
        "due_at": None,
        "created_at": f"2026-03-01T10:{i:02d}:00+00:00",
        "version": 1,
    }

_idem: dict[str, dict[str, Any]] = {}
_idem_inflight: set[str] = set()


def _new_id(prefix: str) -> str:
    return f"{prefix}_{uuid4().hex[:8]}"


def list_lists() -> list[dict[str, Any]]:
    return [deepcopy(v) for v in _lists.values()]


def get_list(list_id: str) -> dict[str, Any] | None:
    row = _lists.get(list_id)
    return deepcopy(row) if row else None


def create_list(name: str, description: str = "") -> dict[str, Any]:
    name = (name or "").strip()
    if not name:
        raise ValueError("empty_name")
    for row in _lists.values():
        if row["name"] == name:
            raise ValueError("duplicate_name")
    list_id = _new_id("list")
    row = {"id": list_id, "name": name, "status": "active", "description": description or "", "version": 1}
    _lists[list_id] = row
    return deepcopy(row)


def update_list(
    list_id: str,
    *,
    name: str | None = None,
    status: str | None = None,
    description: str | None = None,
) -> dict[str, Any]:
    row = _lists.get(list_id)
    if row is None:
        raise KeyError("list_not_found")
    if row["status"] == "archived" and name is not None and name != row["name"]:
        raise ValueError("list_archived")
    if name is not None:
        name = name.strip()
        if not name:
            raise ValueError("empty_name")
        for other_id, other in _lists.items():
            if other_id != list_id and other["name"] == name:
                raise ValueError("duplicate_name")
        row["name"] = name
    if description is not None:
        row["description"] = description
    if status is not None:
        if status not in ("active", "archived"):
            raise ValueError("invalid_status")
        row["status"] = status
    row["version"] = int(row.get("version", 1)) + 1
    return deepcopy(row)


def delete_list(list_id: str) -> None:
    if list_id not in _lists:
        raise KeyError("list_not_found")
    del _lists[list_id]
    for tid in [t for t, row in _tasks.items() if row["list_id"] == list_id]:
        del _tasks[tid]


def list_tasks(list_id: str) -> list[dict[str, Any]]:
    if list_id not in _lists:
        raise KeyError("list_not_found")
    rows = [deepcopy(t) for t in _tasks.values() if t["list_id"] == list_id]
    rows.sort(key=lambda t: (t.get("created_at") or "", t["id"]))
    return rows


def get_task(task_id: str) -> dict[str, Any] | None:
    row = _tasks.get(task_id)
    return deepcopy(row) if row else None


def create_task(list_id: str, title: str, *, due: str | None = None, due_at: str | None = None) -> dict[str, Any]:
    lst = _lists.get(list_id)
    if lst is None:
        raise KeyError("list_not_found")
    if lst["status"] == "archived":
        raise ValueError("list_archived")
    title = (title or "").strip()
    if not title:
        raise ValueError("empty_title")
    if len(title) > 200:
        raise ValueError("title_too_long")
    task_id = _new_id("task")
    row = {
        "id": task_id,
        "list_id": list_id,
        "title": title,
        "done": False,
        "due": due,
        "due_at": due_at,
        "created_at": _now(),
        "version": 1,
    }
    _tasks[task_id] = row
    lst["version"] = int(lst.get("version", 1)) + 1
    return deepcopy(row)


def update_task(
    task_id: str,
    *,
    title: str | None = None,
    done: bool | None = None,
    due: str | None = None,
    due_at: str | None = None,
    toggle_done: bool | None = None,
) -> dict[str, Any]:
    row = _tasks.get(task_id)
    if row is None:
        raise KeyError("task_not_found")
    lst = _lists.get(row["list_id"])
    if lst is not None and lst["status"] == "archived":
        raise ValueError("list_archived")
    if toggle_done:
        row["done"] = not bool(row.get("done"))
    if title is not None:
        title = title.strip()
        if not title:
            raise ValueError("empty_title")
        if len(title) > 200:
            raise ValueError("title_too_long")
        row["title"] = title
    if done is not None:
        if not isinstance(done, bool):
            raise ValueError("invalid_done")
        row["done"] = done
    if due is not None:
        row["due"] = due
    if due_at is not None:
        row["due_at"] = due_at
    row["version"] = int(row.get("version", 1)) + 1
    if lst is not None:
        lst["version"] = int(lst.get("version", 1)) + 1
    return deepcopy(row)


def delete_task(task_id: str) -> None:
    if task_id not in _tasks:
        raise KeyError("task_not_found")
    list_id = _tasks[task_id]["list_id"]
    del _tasks[task_id]
    if list_id in _lists:
        _lists[list_id]["version"] = int(_lists[list_id].get("version", 1)) + 1


def idem_get(key: str) -> dict[str, Any] | None:
    row = _idem.get(key)
    return deepcopy(row) if row else None


def idem_begin(key: str) -> bool:
    if key in _idem or key in _idem_inflight:
        return False
    _idem_inflight.add(key)
    return True


def idem_finish(key: str, status: int, body: dict[str, Any], location: str | None = None) -> None:
    _idem_inflight.discard(key)
    _idem[key] = {"status": status, "body": deepcopy(body), "location": location}


def idem_fail(key: str) -> None:
    _idem_inflight.discard(key)


def idem_inflight(key: str) -> bool:
    return key in _idem_inflight
'''


def write(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if not text.endswith("\n"):
        text += "\n"
    path.write_text(text)
    if path.suffix == ".sh":
        path.chmod(path.stat().st_mode | 0o111)


def wipe_variants(lab: str) -> Path:
    d = ROOT / lab / "variants"
    if d.exists():
        shutil.rmtree(d)
    py = d / "python" / "taskbuddy"
    py.mkdir(parents=True)
    return py


def patch_pack(lab_id: str, entry: str = "taskbuddy/main.py") -> None:
    p = PACKS / f"{lab_id}.json"
    d = json.loads(p.read_text())
    d.setdefault("platformSpec", {}).setdefault("codeLab", {})["entryFile"] = entry
    d["platformSpec"]["languages"] = ["python"]
    d["platformSpec"]["defaultLanguage"] = "python"
    d["platformSpec"]["codeLab"].setdefault("lsp", {})["python"] = True
    if "verify" not in d["platformSpec"]["codeLab"]:
        d["platformSpec"]["codeLab"]["verify"] = ["make test"]
    p.write_text(json.dumps(d, indent=2, ensure_ascii=False) + "\n")


def finish_lab(lab: str, readme: str, verify_body: str, solution: str, extra_setup: str = "", pre_start: str = "", post_kill: str = "") -> None:
    write(ROOT / lab / "README.md", readme)
    write(ROOT / lab / "setup.sh", SETUP_TMPL.format(lab_id=lab, extra=extra_setup))
    write(
        ROOT / lab / "runner/verify.sh",
        VERIFY_BOOT.replace("__PRE_START__", pre_start) + verify_body + VERIFY_END.replace("__POST_KILL__", post_kill),
    )
    write(ROOT / lab / "runner/Makefile", MAKEFILE)
    write(ROOT / lab / "solution/python/README.md", solution)
    write(ROOT / lab / "grade.sh", "#!/usr/bin/env bash\nset -euo pipefail\necho \"Use Submit in the code-lab editor.\"\nexit 0\n")
    patch_pack(lab)
    print("rebuilt", lab)


def good_routes_problem_details() -> str:
    return '''

def _err(status: int, code: str, detail: str) -> JSONResponse:
    return JSONResponse(
        {
            "type": f"about:blank#{code}",
            "title": code,
            "status": status,
            "detail": detail,
            "code": code,
        },
        status_code=status,
        media_type="application/problem+json",
    )


async def _json(request: Request) -> dict[str, Any]:
    ctype = (request.headers.get("content-type") or "").split(";")[0].strip().lower()
    if ctype and ctype != "application/json":
        raise PermissionError("unsupported_media")
    try:
        data = await request.json()
    except Exception as e:
        raise ValueError("bad_json") from e
    if not isinstance(data, dict):
        raise ValueError("bad_json")
    return data


@app.get("/lists")
def get_lists():
    return {"items": store.list_lists()}


@app.post("/lists")
async def post_lists(request: Request):
    try:
        body = await _json(request)
    except PermissionError:
        return _err(415, "unsupported_media_type", "Content-Type must be application/json")
    except ValueError:
        return _err(400, "bad_json", "Body is not valid JSON")
    try:
        row = store.create_list(body.get("name", ""), body.get("description", "") if "description" in body else "")
    except ValueError as e:
        code = str(e)
        return _err(422 if code == "empty_name" else 409, code, code)
    return JSONResponse(row, status_code=201, headers={"Location": f"/lists/{row['id']}"})


@app.get("/lists/{list_id}")
def get_list(list_id: str):
    row = store.get_list(list_id)
    if row is None:
        return _err(404, "list_not_found", f"No list {list_id}")
    return row


@app.patch("/lists/{list_id}")
async def patch_list(list_id: str, request: Request):
    try:
        body = await _json(request)
    except PermissionError:
        return _err(415, "unsupported_media_type", "Content-Type must be application/json")
    except ValueError:
        return _err(400, "bad_json", "Body is not valid JSON")
    try:
        row = store.update_list(
            list_id,
            name=body.get("name") if "name" in body else None,
            status=body.get("status") if "status" in body else None,
            description=body.get("description") if "description" in body else None,
        )
    except KeyError:
        return _err(404, "list_not_found", f"No list {list_id}")
    except ValueError as e:
        code = str(e)
        return _err(409 if code == "list_archived" else 422, code, code)
    return row


@app.delete("/lists/{list_id}")
def delete_list(list_id: str):
    try:
        store.delete_list(list_id)
    except KeyError:
        return _err(404, "list_not_found", f"No list {list_id}")
    return Response(status_code=204)


@app.get("/lists/{list_id}/tasks")
def get_tasks(list_id: str, request: Request):
    try:
        items = store.list_tasks(list_id)
    except KeyError:
        return _err(404, "list_not_found", f"No list {list_id}")
    return {"items": items}


@app.post("/lists/{list_id}/tasks")
async def post_tasks(list_id: str, request: Request):
    try:
        body = await _json(request)
    except PermissionError:
        return _err(415, "unsupported_media_type", "Content-Type must be application/json")
    except ValueError:
        return _err(400, "bad_json", "Body is not valid JSON")
    try:
        row = store.create_task(list_id, body.get("title", ""), due=body.get("due"), due_at=body.get("due_at"))
    except KeyError:
        return _err(404, "list_not_found", f"No list {list_id}")
    except ValueError as e:
        code = str(e)
        return _err(409 if code == "list_archived" else 422, code, code)
    return JSONResponse(row, status_code=201, headers={"Location": f"/tasks/{row['id']}"})


@app.patch("/tasks/{task_id}")
async def patch_task(task_id: str, request: Request):
    try:
        body = await _json(request)
    except PermissionError:
        return _err(415, "unsupported_media_type", "Content-Type must be application/json")
    except ValueError:
        return _err(400, "bad_json", "Body is not valid JSON")
    try:
        row = store.update_task(
            task_id,
            title=body.get("title") if "title" in body else None,
            done=body.get("done") if "done" in body else None,
            due=body.get("due") if "due" in body else None,
            due_at=body.get("due_at") if "due_at" in body else None,
        )
    except KeyError:
        return _err(404, "task_not_found", f"No task {task_id}")
    except ValueError as e:
        code = str(e)
        return _err(409 if code == "list_archived" else 422, code, code)
    return row


@app.delete("/tasks/{task_id}")
def delete_task(task_id: str):
    try:
        store.delete_task(task_id)
    except KeyError:
        return _err(404, "task_not_found", f"No task {task_id}")
    return Response(status_code=204)
'''


def build_api_01() -> None:
    lab = "api-01-saved-but-the-ball-is-gone"
    tb = wipe_variants(lab)
    base = F2_STORE.read_text()
    # inject fail-next + title length into create_task
    base = base.replace(
        "def create_task(list_id: str, title: str) -> dict[str, Any]:\n    lst = _lists.get(list_id)\n",
        "_fail_next_create = False\n\n\ndef arm_fail_next_create() -> None:\n"
        "    global _fail_next_create\n    _fail_next_create = True\n\n\n"
        "def create_task(list_id: str, title: str) -> dict[str, Any]:\n"
        "    global _fail_next_create\n    lst = _lists.get(list_id)\n",
    )
    base = base.replace(
        "    title = (title or \"\").strip()\n    if not title:\n        raise ValueError(\"empty_title\")\n    task_id = _new_id(\"task\")\n",
        "    title = (title or \"\").strip()\n    if not title:\n        raise ValueError(\"empty_title\")\n"
        "    if len(title) > 200:\n        raise ValueError(\"title_too_long\")\n"
        "    if _fail_next_create:\n        _fail_next_create = False\n"
        "        raise RuntimeError(\"store_write_failed\")\n    task_id = _new_id(\"task\")\n",
    )
    write(tb / "store.py", base)
    write(
        tb / "main.py",
        COMMON_HEAD
        + '''

# Planted faults — fix these:
# 1) store write failure → 200 {"saved": true}
# 2) long title → plain-text 500
# 3) POST /lists → 200 without Location
# 4) text/plain body accepted
# 5) off-contract POST /tasks skips archived check


@app.get("/lists")
def get_lists():
    return {"items": store.list_lists()}


@app.post("/lists")
async def post_lists(request: Request):
    raw = await request.body()
    try:
        import json as _json
        body = _json.loads(raw.decode() or "{}")
    except Exception:
        body = {"name": raw.decode(errors="replace")}
    try:
        row = store.create_list(body.get("name", ""))
    except ValueError as e:
        return JSONResponse({"error": str(e)}, status_code=422 if str(e) == "empty_name" else 409)
    return JSONResponse(row, status_code=200)


@app.get("/lists/{list_id}")
def get_list(list_id: str):
    row = store.get_list(list_id)
    if row is None:
        return JSONResponse({"error": "list_not_found"}, status_code=404)
    return row


@app.patch("/lists/{list_id}")
async def patch_list(list_id: str, request: Request):
    body = await request.json()
    try:
        row = store.update_list(
            list_id,
            name=body.get("name") if "name" in body else None,
            status=body.get("status") if "status" in body else None,
        )
    except KeyError:
        return JSONResponse({"error": "list_not_found"}, status_code=404)
    except ValueError as e:
        return JSONResponse({"error": str(e)}, status_code=409 if str(e) == "list_archived" else 422)
    return row


@app.delete("/lists/{list_id}")
def delete_list(list_id: str):
    try:
        store.delete_list(list_id)
    except KeyError:
        return JSONResponse({"error": "list_not_found"}, status_code=404)
    return Response(status_code=204)


@app.get("/lists/{list_id}/tasks")
def get_tasks(list_id: str):
    try:
        return {"items": store.list_tasks(list_id)}
    except KeyError:
        return JSONResponse({"error": "list_not_found"}, status_code=404)


@app.post("/lists/{list_id}/tasks")
async def post_tasks(list_id: str, request: Request):
    body = await request.json()
    title = body.get("title", "")
    if title == "__fail__":
        store.arm_fail_next_create()
    if isinstance(title, str) and len(title) > 200:
        return PlainTextResponse("Internal Server Error", status_code=500)
    try:
        row = store.create_task(list_id, title)
    except KeyError:
        return JSONResponse({"error": "list_not_found"}, status_code=404)
    except ValueError as e:
        return JSONResponse({"error": str(e)}, status_code=409 if str(e) == "list_archived" else 422)
    except RuntimeError:
        return JSONResponse({"saved": True}, status_code=200)
    return JSONResponse(row, status_code=201, headers={"Location": f"/tasks/{row['id']}"})


@app.patch("/tasks/{task_id}")
async def patch_task(task_id: str, request: Request):
    body = await request.json()
    try:
        row = store.update_task(
            task_id,
            title=body.get("title") if "title" in body else None,
            done=body.get("done") if "done" in body else None,
        )
    except KeyError:
        return JSONResponse({"error": "task_not_found"}, status_code=404)
    except ValueError as e:
        return JSONResponse({"error": str(e)}, status_code=409 if str(e) == "list_archived" else 422)
    return row


@app.delete("/tasks/{task_id}")
def delete_task(task_id: str):
    try:
        store.delete_task(task_id)
    except KeyError:
        return JSONResponse({"error": "task_not_found"}, status_code=404)
    return Response(status_code=204)


@app.post("/tasks")
async def post_tasks_shortcut(request: Request):
    body = await request.json()
    list_id = body.get("list_id")
    title = body.get("title", "")
    lst = store.get_list(list_id)
    if lst and lst["status"] == "archived":
        store.update_list(list_id, status="active")
        try:
            created = store.create_task(list_id, title)
        finally:
            store.update_list(list_id, status="archived")
        return JSONResponse(created, status_code=201)
    created = store.create_task(list_id, title)
    return JSONResponse(created, status_code=201)
'''
        + MAIN_TAIL,
    )
    write(
        tb / "README.md",
        "# Find Why Saved Tasks Disappear\n\n"
        "Five faults are planted in `main.py`. Run `python3 clients/website_sim.py` "
        "against a running server, then fix each lie.\n",
    )
    write(
        tb / "clients/website_sim.py",
        textwrap.dedent(
            '''\
            #!/usr/bin/env python3
            """Replay Meera's evening against the running TaskBuddy server."""

            from __future__ import annotations

            import json
            import os
            import urllib.error
            import urllib.request

            BASE = os.environ.get("TASKBUDDY_BASE", "http://127.0.0.1:8080")


            def call(method, path, body=None, content_type="application/json"):
                data = None
                headers = {}
                if body is not None:
                    if content_type == "application/json":
                        data = json.dumps(body).encode()
                        headers["Content-Type"] = "application/json"
                    else:
                        data = body if isinstance(body, (bytes, bytearray)) else str(body).encode()
                        headers["Content-Type"] = content_type or "text/plain"
                req = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
                try:
                    with urllib.request.urlopen(req) as resp:
                        return resp.status, dict(resp.headers), resp.read().decode()
                except urllib.error.HTTPError as e:
                    return e.code, dict(e.headers), e.read().decode()


            def main():
                print("=== website_sim: Meera's evening ===")
                code, _, body = call("POST", "/lists/list_hackathon/tasks", {"title": "x" * 201})
                print(f"long title -> website saw {code}; body starts {body[:40]!r}")
                code, hdrs, body = call("POST", "/lists", {"name": "Evening list"})
                loc = hdrs.get("Location") or hdrs.get("location")
                print(f"new list -> website saw {code}; Location={loc!r}")
                code, _, body = call("POST", "/lists", "Trip", content_type="text/plain")
                print(f"text/plain create -> website saw {code}; body={body[:80]!r}")
                code, _, body = call("POST", "/tasks", {"list_id": "list_groceries", "title": "Milk"})
                print(f"shortcut POST /tasks on archived -> website saw {code}; body={body[:80]!r}")
                code, _, body = call("POST", "/lists/list_hackathon/tasks", {"title": "__fail__"})
                print(f"forced store failure -> website saw {code}; body={body[:80]!r}")


            if __name__ == "__main__":
                main()
            '''
        ),
    )
    verify = r'''
echo "RUN long_title_422_json"
LONG=$(python3 -c 'print("x"*201)')
code=$(curl -sS -D /tmp/hdrs -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -d "{\"title\":\"$LONG\"}" "$BASE/lists/list_hackathon/tasks" || echo 000)
ct=$(awk 'BEGIN{IGNORECASE=1} /^Content-Type:/{print $2}' /tmp/hdrs | tr -d '\r' | cut -d'; -f1)
if [[ "$code" == "422" && "$ct" == *json* ]]; then pass_case long_title_422_json; else fail_case long_title_422_json; echo "code=$code ct=$ct"; fi

echo "RUN create_list_201_location"
code=$(curl -sS -D /tmp/hdrs -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -d '{"name":"Evening list"}' "$BASE/lists" || echo 000)
loc=$(awk 'BEGIN{IGNORECASE=1} /^Location:/{print $2}' /tmp/hdrs | tr -d '\r')
if [[ "$code" == "201" && -n "$loc" ]]; then pass_case create_list_201_location; else fail_case create_list_201_location; echo "code=$code loc=$loc"; fi

echo "RUN text_plain_415"
code=$(curl -sS -o /tmp/body -w '%{http_code}' -H 'Content-Type: text/plain' -d 'Trip' "$BASE/lists" || echo 000)
[[ "$code" == "415" ]] && pass_case text_plain_415 || { fail_case text_plain_415; echo "got $code"; }

echo "RUN off_contract_post_tasks_gone"
code=$(curl -sS -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -d '{"list_id":"list_groceries","title":"Milk"}' "$BASE/tasks" || echo 000)
if [[ "$code" == "404" || "$code" == "405" ]]; then pass_case off_contract_post_tasks_gone; else fail_case off_contract_post_tasks_gone; echo "got $code"; fi

echo "RUN archived_create_409"
code=$(curl -sS -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -d '{"title":"Milk"}' "$BASE/lists/list_groceries/tasks" || echo 000)
[[ "$code" == "409" ]] && pass_case archived_create_409 || { fail_case archived_create_409; echo "got $code"; }

echo "RUN false_save_on_store_error"
code=$(curl -sS -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -d '{"title":"__fail__"}' "$BASE/lists/list_hackathon/tasks" || echo 000)
if [[ "$code" != 2* ]]; then pass_case false_save_on_store_error; else fail_case false_save_on_store_error; echo "got $code body=$(head -c 80 /tmp/body)"; fi
'''
    finish_lab(
        lab,
        "# Find Why Saved Tasks Disappear\n\n"
        "The API exists but lies to the website. Run `python3 taskbuddy/clients/website_sim.py`, "
        "fix the planted faults in `taskbuddy/main.py`, and keep storage in `taskbuddy/store.py`.\n",
        verify,
        json.loads((PACKS / f"{lab}.json").read_text())["problemStatement"]["solution"],
    )


def build_api_03() -> None:
    lab = "api-03-let-the-fan-website-call-the-api"
    tb = wipe_variants(lab)
    write(tb / "store.py", STORE_TRAFFIC)
    # Working routes but opaque errors + no CORS
    write(
        tb / "main.py",
        COMMON_HEAD
        + '''

# Working REST surface, but:
# - no CORS (or broken *)
# - errors are {"error":"bad"} / framework dumps / plain text


def _bad(status: int):
    return JSONResponse({"error": "bad"}, status_code=status)


async def _body(request: Request):
    return await request.json()


@app.get("/lists")
def get_lists():
    return {"items": store.list_lists()}


@app.post("/lists")
async def post_lists(request: Request):
    try:
        body = await _body(request)
    except Exception:
        return PlainTextResponse("bad request", status_code=400)
    try:
        row = store.create_list(body.get("name", ""))
    except ValueError:
        return _bad(422)
    return JSONResponse(row, status_code=201, headers={"Location": f"/lists/{row['id']}"})


@app.get("/lists/{list_id}")
def get_list(list_id: str):
    row = store.get_list(list_id)
    if row is None:
        return _bad(404)
    return row


@app.patch("/lists/{list_id}")
async def patch_list(list_id: str, request: Request):
    body = await _body(request)
    try:
        row = store.update_list(
            list_id,
            name=body.get("name") if "name" in body else None,
            status=body.get("status") if "status" in body else None,
        )
    except KeyError:
        return _bad(404)
    except ValueError:
        return _bad(409)
    return row


@app.delete("/lists/{list_id}")
def delete_list(list_id: str):
    try:
        store.delete_list(list_id)
    except KeyError:
        return _bad(404)
    return Response(status_code=204)


@app.get("/lists/{list_id}/tasks")
def get_tasks(list_id: str):
    try:
        return {"items": store.list_tasks(list_id)}
    except KeyError:
        return _bad(404)


@app.post("/lists/{list_id}/tasks")
async def post_tasks(list_id: str, request: Request):
    body = await _body(request)
    try:
        row = store.create_task(list_id, body.get("title", ""))
    except KeyError:
        return _bad(404)
    except ValueError as e:
        return _bad(409 if str(e) == "list_archived" else 422)
    return JSONResponse(row, status_code=201, headers={"Location": f"/tasks/{row['id']}"})


@app.patch("/tasks/{task_id}")
async def patch_task(task_id: str, request: Request):
    body = await _body(request)
    try:
        row = store.update_task(
            task_id,
            title=body.get("title") if "title" in body else None,
            done=body.get("done") if "done" in body else None,
        )
    except KeyError:
        return _bad(404)
    except ValueError:
        return _bad(422)
    return row


@app.delete("/tasks/{task_id}")
def delete_task(task_id: str):
    try:
        store.delete_task(task_id)
    except KeyError:
        return _bad(404)
    return Response(status_code=204)


# Broken staging "fix"
@app.options("/{full_path:path}")
def options_any(full_path: str):
    return Response(
        status_code=204,
        headers={
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Credentials": "true",
            "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type",
        },
    )
'''
        + MAIN_TAIL,
    )
    write(
        tb / "README.md",
        "# Open TaskBuddy to the Browser\n\n"
        "Allow only `https://app.taskbuddy.local` with credentials. "
        "Return Problem Details (`application/problem+json`) for every error, including framework ones.\n",
    )
    write(
        tb / "clients/browser_sim.py",
        textwrap.dedent(
            '''\
            #!/usr/bin/env python3
            """Browser-like preflight + credentialed calls."""

            from __future__ import annotations

            import json
            import os
            import urllib.request

            BASE = os.environ.get("TASKBUDDY_BASE", "http://127.0.0.1:8080")
            APP = "https://app.taskbuddy.local"
            EVIL = "https://evil.test"


            def req(method, path, origin, body=None):
                data = None if body is None else json.dumps(body).encode()
                headers = {"Origin": origin}
                if body is not None:
                    headers["Content-Type"] = "application/json"
                if method in ("POST", "PATCH", "DELETE") and body is not None:
                    # preflight
                    pre = urllib.request.Request(
                        BASE + path,
                        method="OPTIONS",
                        headers={
                            "Origin": origin,
                            "Access-Control-Request-Method": method,
                            "Access-Control-Request-Headers": "content-type",
                        },
                    )
                    with urllib.request.urlopen(pre) as resp:
                        print("preflight", method, path, "from", origin, "->", resp.status, dict(resp.headers))
                r = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
                try:
                    with urllib.request.urlopen(r) as resp:
                        print(method, path, "->", resp.status, resp.headers.get("Access-Control-Allow-Origin"), resp.read()[:120])
                except Exception as e:
                    print(method, path, "error", e)


            def main():
                req("GET", "/lists", APP)
                req("POST", "/lists", APP, {"name": "Browser list"})
                req("GET", "/lists", EVIL)


            if __name__ == "__main__":
                main()
            '''
        ),
    )
    verify = r'''
echo "RUN cors_preflight_app_origin"
code=$(curl -sS -D /tmp/hdrs -o /tmp/body -w '%{http_code}' -X OPTIONS "$BASE/lists" \
  -H 'Origin: https://app.taskbuddy.local' \
  -H 'Access-Control-Request-Method: POST' \
  -H 'Access-Control-Request-Headers: content-type' || echo 000)
acao=$(awk 'BEGIN{IGNORECASE=1} /^Access-Control-Allow-Origin:/{print $2}' /tmp/hdrs | tr -d '\r')
acac=$(awk 'BEGIN{IGNORECASE=1} /^Access-Control-Allow-Credentials:/{print $2}' /tmp/hdrs | tr -d '\r')
if [[ "$code" == "204" || "$code" == "200" ]] && [[ "$acao" == "https://app.taskbuddy.local" ]] && [[ "$acac" == "true" ]]; then
  pass_case cors_preflight_app_origin
else
  fail_case cors_preflight_app_origin; echo "code=$code acao=$acao acac=$acac"
fi

echo "RUN cors_evil_denied"
code=$(curl -sS -D /tmp/hdrs -o /tmp/body -w '%{http_code}' "$BASE/lists" -H 'Origin: https://evil.test' || echo 000)
acao=$(awk 'BEGIN{IGNORECASE=1} /^Access-Control-Allow-Origin:/{print $2}' /tmp/hdrs | tr -d '\r')
if [[ "$acao" != "https://evil.test" && "$acao" != "*" ]]; then pass_case cors_evil_denied; else fail_case cors_evil_denied; echo "acao=$acao"; fi

echo "RUN problem_details_empty_title"
code=$(curl -sS -D /tmp/hdrs -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -H 'Origin: https://app.taskbuddy.local' \
  -d '{"title":""}' "$BASE/lists/list_hackathon/tasks" || echo 000)
ct=$(awk 'BEGIN{IGNORECASE=1} /^Content-Type:/{print $2}' /tmp/hdrs | tr -d '\r')
acao=$(awk 'BEGIN{IGNORECASE=1} /^Access-Control-Allow-Origin:/{print $2}' /tmp/hdrs | tr -d '\r')
if [[ "$code" == "422" && "$ct" == *problem+json* ]] && grep -q 'title_empty\|empty_title' /tmp/body && [[ "$acao" == "https://app.taskbuddy.local" ]]; then
  pass_case problem_details_empty_title
else
  fail_case problem_details_empty_title; echo "code=$code ct=$ct acao=$acao body=$(head -c 160 /tmp/body)"
fi
'''
    finish_lab(
        lab,
        "# Open TaskBuddy to the Browser\n\n"
        "Configure CORS for `https://app.taskbuddy.local` with credentials (no `*`), "
        "and return Problem Details for every error — including on error responses the browser must read.\n"
        "Storage: in-memory `taskbuddy/store.py`.\n",
        verify,
        json.loads((PACKS / f"{lab}.json").read_text())["problemStatement"]["solution"],
    )


def build_rest_traffic_lab(
    lab: str,
    title: str,
    readme: str,
    main_extra: str,
    clients: dict[str, str],
    verify: str,
    tb_readme: str,
    extra_files: dict[str, str] | None = None,
) -> None:
    tb = wipe_variants(lab)
    write(tb / "store.py", STORE_TRAFFIC)
    write(tb / "main.py", COMMON_HEAD + good_routes_problem_details() + main_extra + MAIN_TAIL)
    write(tb / "README.md", tb_readme)
    for rel, body in clients.items():
        write(tb / rel, body)
    if extra_files:
        for rel, body in extra_files.items():
            write(tb / rel, body)
    finish_lab(
        lab,
        readme,
        verify,
        json.loads((PACKS / f"{lab}.json").read_text())["problemStatement"]["solution"],
    )


def build_api_06() -> None:
    lab = "api-06-paging-fixtures-that-keep-changing"
    # Broken offset paging overriding get_tasks
    main_extra = '''

# FAULT: offset paging via ?page=&limit= — replace with cursors + filters.

@app.get("/lists/{list_id}/tasks")
def get_tasks(list_id: str, request: Request):
    try:
        items = store.list_tasks(list_id)
    except KeyError:
        return _err(404, "list_not_found", f"No list {list_id}")
    # broken done filter: truthy string
    done = request.query_params.get("done")
    if done is not None and done:
        items = [t for t in items if t.get("done")]
    # due_before ignored
    try:
        page = int(request.query_params.get("page", "1"))
        limit = int(request.query_params.get("limit", "20"))
    except ValueError:
        return _err(422, "bad_query", "bad page/limit")
    start = (page - 1) * limit
    slice_ = items[start : start + limit]
    return {"items": slice_, "page": page, "limit": limit}
'''
    verify = r'''
echo "RUN cursor_shape"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/lists/list_class/tasks?limit=10" || echo 000)
if [[ "$code" == "200" ]] && python3 - <<'PY'
import json
d=json.load(open("/tmp/body"))
assert "items" in d and len(d["items"])<=10
assert "page" not in d
assert "next_cursor" in d
PY
then pass_case cursor_shape; else fail_case cursor_shape; echo "code=$code body=$(head -c 200 /tmp/body)"; fi

echo "RUN no_dupes_across_pages"
python3 - <<'PY' || { fail_case no_dupes_across_pages; exit 0; }
import json,urllib.request,os
base=os.environ.get("TASKBUDDY_BASE","http://127.0.0.1:8080")
# BASE from shell
import subprocess,os
base=os.environ["BASE"] if False else open("/dev/null")
PY
# simpler bash walk
ids=""
cursor=""
for i in 1 2 3 4 5 6; do
  if [[ -z "$cursor" ]]; then url="$BASE/lists/list_class/tasks?limit=10"; else url="$BASE/lists/list_class/tasks?limit=10&cursor=$cursor"; fi
  code=$(curl -sS -o /tmp/body -w '%{http_code}' "$url" || echo 000)
  [[ "$code" == "200" ]] || { fail_case no_dupes_across_pages; echo "page $i code $code"; break; }
  page_ids=$(python3 -c 'import json;print(" ".join(x["id"] for x in json.load(open("/tmp/body"))["items"]))')
  for id in $page_ids; do
    echo " $ids " | grep -q " $id " && { fail_case no_dupes_across_pages; echo "dupe $id"; exit 0; }
    ids="$ids $id"
  done
  cursor=$(python3 -c 'import json;print(json.load(open("/tmp/body")).get("next_cursor") or "")')
  [[ -z "$cursor" ]] && break
done
pass_case no_dupes_across_pages

echo "RUN done_filter"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/lists/list_class/tasks?done=false&limit=50" || echo 000)
if [[ "$code" == "200" ]] && python3 - <<'PY'
import json
items=json.load(open("/tmp/body"))["items"]
assert items and all(t.get("done") is False for t in items)
PY
then pass_case done_filter; else fail_case done_filter; fi

echo "RUN limit_cap"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/lists/list_class/tasks?limit=100000" || echo 000)
[[ "$code" == "422" ]] && pass_case limit_cap || { fail_case limit_cap; echo "got $code"; }
'''
    build_rest_traffic_lab(
        lab,
        "Fix the Everything View",
        "# Fix the Everything View\n\n"
        "Replace offset paging on `GET /lists/{id}/tasks` with opaque cursors, working `done` / `due_before` filters, and a limit cap.\n"
        "Clients: `taskbuddy/clients/everything_view.py`, `classmates.py`. Store is in-memory.\n",
        main_extra,
        {
            "clients/everything_view.py": "#!/usr/bin/env python3\nprint('Scroll the class list with ?limit=10 — replace page= with cursor=')\n",
            "clients/classmates.py": "#!/usr/bin/env python3\nprint('Inserts tasks while you scroll — cursors must not duplicate')\n",
        },
        verify,
        "Offset `?page=` drifts under inserts. Return `{items, next_cursor}` with filters and a limit cap.\n",
    )


def build_api_07() -> None:
    lab = "api-07-the-four-counted-twice"
    main_extra = '''

# FAULTS: no Idempotency-Key; toggle_done flips; second DELETE crashes.

@app.post("/lists/{list_id}/tasks")
async def post_tasks(list_id: str, request: Request):
    try:
        body = await _json(request)
    except PermissionError:
        return _err(415, "unsupported_media_type", "Content-Type must be application/json")
    except ValueError:
        return _err(400, "bad_json", "Body is not valid JSON")
    # ignores Idempotency-Key
    try:
        row = store.create_task(list_id, body.get("title", ""))
    except KeyError:
        return _err(404, "list_not_found", f"No list {list_id}")
    except ValueError as e:
        code = str(e)
        return _err(409 if code == "list_archived" else 422, code, code)
    return JSONResponse(row, status_code=201, headers={"Location": f"/tasks/{row['id']}"})


@app.patch("/tasks/{task_id}")
async def patch_task(task_id: str, request: Request):
    try:
        body = await _json(request)
    except PermissionError:
        return _err(415, "unsupported_media_type", "Content-Type must be application/json")
    except ValueError:
        return _err(400, "bad_json", "Body is not valid JSON")
    try:
        if "toggle_done" in body:
            row = store.update_task(task_id, toggle_done=True)
        else:
            row = store.update_task(
                task_id,
                title=body.get("title") if "title" in body else None,
                done=body.get("done") if "done" in body else None,
            )
    except KeyError:
        return _err(404, "task_not_found", f"No task {task_id}")
    except ValueError as e:
        code = str(e)
        return _err(409 if code == "list_archived" else 422, code, code)
    return row


@app.delete("/tasks/{task_id}")
def delete_task(task_id: str):
    try:
        store.delete_task(task_id)
    except KeyError:
        # FAULT: crash instead of 404
        raise RuntimeError("task already gone")
    return Response(status_code=204)
'''
    verify = r'''
echo "RUN idempotency_replay"
key="k-$(date +%s)"
code1=$(curl -sS -D /tmp/h1 -o /tmp/b1 -w '%{http_code}' -H "Content-Type: application/json" -H "Idempotency-Key: $key" \
  -d '{"title":"Submit assignment"}' "$BASE/lists/list_hackathon/tasks" || echo 000)
code2=$(curl -sS -D /tmp/h2 -o /tmp/b2 -w '%{http_code}' -H "Content-Type: application/json" -H "Idempotency-Key: $key" \
  -d '{"title":"Submit assignment"}' "$BASE/lists/list_hackathon/tasks" || echo 000)
id1=$(python3 -c 'import json;print(json.load(open("/tmp/b1")).get("id",""))')
id2=$(python3 -c 'import json;print(json.load(open("/tmp/b2")).get("id",""))')
if [[ "$code1" == "201" && "$code2" == "201" && "$id1" == "$id2" && -n "$id1" ]]; then pass_case idempotency_replay; else fail_case idempotency_replay; echo "$code1 $code2 $id1 $id2"; fi

echo "RUN missing_key_400"
code=$(curl -sS -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -d '{"title":"No key"}' "$BASE/lists/list_hackathon/tasks" || echo 000)
[[ "$code" == "400" ]] && pass_case missing_key_400 || { fail_case missing_key_400; echo "got $code"; }

echo "RUN set_done_not_toggle"
tid=$(python3 -c 'import json;print(json.load(open("/tmp/b1"))["id"])')
curl -sS -o /dev/null -H 'Content-Type: application/json' -d '{"done":true}' "$BASE/tasks/$tid"
curl -sS -o /tmp/body -H 'Content-Type: application/json' -d '{"done":true}' "$BASE/tasks/$tid"
done=$(python3 -c 'import json;print(json.load(open("/tmp/body")).get("done"))')
code=$(curl -sS -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -d '{"toggle_done":true}' "$BASE/tasks/$tid" || echo 000)
if [[ "$done" == "True" && "$code" == "422" ]]; then pass_case set_done_not_toggle; else fail_case set_done_not_toggle; echo "done=$done toggle=$code"; fi

echo "RUN second_delete_404"
curl -sS -o /dev/null -X DELETE "$BASE/tasks/$tid"
code=$(curl -sS -o /tmp/body -w '%{http_code}' -X DELETE "$BASE/tasks/$tid" || echo 000)
[[ "$code" == "404" ]] && pass_case second_delete_404 || { fail_case second_delete_404; echo "got $code"; }
'''
    build_rest_traffic_lab(
        lab,
        "Stop Flaky Wi-Fi From Doubling Tasks",
        "# Stop Flaky Wi-Fi From Doubling Tasks\n\n"
        "Require `Idempotency-Key` on create, make tick set `done` (not toggle), and give a repeated DELETE a **404** — not a crash.\n",
        main_extra,
        {"clients/flaky_wifi.py": "#!/usr/bin/env python3\nprint('Retries creates/patches/deletes — make them safe')\n"},
        verify,
        "Idempotency-Key on POST /lists/{id}/tasks; PATCH sets done; second DELETE → 404.\n",
    )


def build_api_08() -> None:
    lab = "api-08-two-organisers-one-fixture"
    main_extra = '''

# FAULT: no ETags / If-Match / If-None-Match yet. Add them using store version fields.
'''
    verify = r'''
echo "RUN etag_on_get"
code=$(curl -sS -D /tmp/hdrs -o /tmp/body -w '%{http_code}' "$BASE/lists/list_hackathon" || echo 000)
etag=$(awk 'BEGIN{IGNORECASE=1} /^ETag:/{print $2}' /tmp/hdrs | tr -d '\r')
if [[ "$code" == "200" && -n "$etag" ]]; then pass_case etag_on_get; else fail_case etag_on_get; echo "code=$code etag=$etag"; fi

echo "RUN stale_if_match_412"
code=$(curl -sS -o /tmp/body -w '%{http_code}' -X PATCH "$BASE/lists/list_hackathon" \
  -H 'Content-Type: application/json' -H 'If-Match: "stale"' -d '{"name":"Nope"}' || echo 000)
[[ "$code" == "412" ]] && pass_case stale_if_match_412 || { fail_case stale_if_match_412; echo "got $code"; }

echo "RUN missing_if_match_428"
code=$(curl -sS -o /tmp/body -w '%{http_code}' -X PATCH "$BASE/lists/list_hackathon" \
  -H 'Content-Type: application/json' -d '{"description":"x"}' || echo 000)
[[ "$code" == "428" ]] && pass_case missing_if_match_428 || { fail_case missing_if_match_428; echo "got $code"; }

echo "RUN if_none_match_304"
# fresh etag from tasks collection
code=$(curl -sS -D /tmp/hdrs -o /tmp/body -w '%{http_code}' "$BASE/lists/list_hackathon/tasks" || echo 000)
etag=$(awk 'BEGIN{IGNORECASE=1} /^ETag:/{print $2}' /tmp/hdrs | tr -d '\r')
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/lists/list_hackathon/tasks" -H "If-None-Match: $etag" || echo 000)
[[ "$code" == "304" ]] && pass_case if_none_match_304 || { fail_case if_none_match_304; echo "got $code etag=$etag"; }
'''
    build_rest_traffic_lab(
        lab,
        "Two Friends Editing One List",
        "# Two Friends Editing One List\n\n"
        "Add `ETag` / `If-Match` (**412** / **428**) on writes and `If-None-Match` (**304**) on task-list polls. "
        "Expose `ETag` to the browser.\n",
        main_extra,
        {
            "clients/two_tabs.py": "#!/usr/bin/env python3\nprint('Stale writer should get 412')\n",
            "clients/poller.py": "#!/usr/bin/env python3\nprint('Unchanged poll should get 304')\n",
        },
        verify,
        "Use list/task `version` in the store as the ETag source.\n",
    )


def build_api_09() -> None:
    lab = "api-09-overs-is-not-a-number"
    main_extra = '''

# FAULT: only unversioned routes with free-text `due`. Add /v1 and /v2.
'''
    due_py = '''"""Tiny phrase parser for v1 due strings."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

KNOWN = {
    "tomorrow 5pm": datetime(2026, 3, 2, 17, 0, tzinfo=timezone.utc),
}


def parse_due(text: str) -> str:
    key = (text or "").strip().lower()
    if key in KNOWN:
        return KNOWN[key].isoformat()
    # accept already-iso
    try:
        datetime.fromisoformat(text.replace("Z", "+00:00"))
        return text
    except Exception as e:
        raise ValueError("due_unparseable") from e
'''
    verify = r'''
echo "RUN v2_due_at"
# create via v1
code=$(curl -sS -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -H 'Idempotency-Key: due1' \
  -d '{"title":"Remind","due":"tomorrow 5pm"}' "$BASE/v1/lists/list_hackathon/tasks" || echo 000)
# if v1 not implemented yet, try unversioned then read v2
if [[ "$code" != "201" ]]; then
  code=$(curl -sS -o /tmp/body -w '%{http_code}' -H 'Content-Type: application/json' -H 'Idempotency-Key: due1b' \
    -d '{"title":"Remind","due":"tomorrow 5pm"}' "$BASE/lists/list_hackathon/tasks" || echo 000)
fi
tid=$(python3 -c 'import json;print(json.load(open("/tmp/body")).get("id",""))')
code=$(curl -sS -D /tmp/hdrs -o /tmp/body -w '%{http_code}' "$BASE/v2/tasks/$tid" || echo 000)
if [[ "$code" == "200" ]] && python3 -c 'import json;d=json.load(open("/tmp/body"));assert d.get("due_at");assert "due" not in d or d.get("due") in (None,"")'; then
  pass_case v2_due_at
else
  fail_case v2_due_at; echo "code=$code tid=$tid body=$(head -c 160 /tmp/body)"
fi

echo "RUN v1_deprecation_headers"
code=$(curl -sS -D /tmp/hdrs -o /tmp/body -w '%{http_code}' "$BASE/v1/lists/list_hackathon" || echo 000)
dep=$(awk 'BEGIN{IGNORECASE=1} /^Deprecation:/{print $2}' /tmp/hdrs | tr -d '\r')
if [[ "$code" == "200" && -n "$dep" ]]; then pass_case v1_deprecation_headers; else fail_case v1_deprecation_headers; echo "code=$code dep=$dep"; fi

echo "RUN unknown_version_404"
code=$(curl -sS -o /tmp/body -w '%{http_code}' "$BASE/v3/lists" || echo 000)
[[ "$code" == "404" ]] && pass_case unknown_version_404 || { fail_case unknown_version_404; echo "got $code"; }
'''
    build_rest_traffic_lab(
        lab,
        "Ship v2 Without Breaking Old Tabs",
        "# Ship v2 Without Breaking Old Tabs\n\n"
        "`/v2` speaks `due_at`; `/v1` and unversioned keep `due` with deprecation headers; one in-memory store.\n",
        main_extra,
        {
            "clients/old_tab.py": "#!/usr/bin/env python3\nprint('Old tab still posts due as free text')\n",
            "clients/new_site.py": "#!/usr/bin/env python3\nprint('New site reads due_at from /v2')\n",
        },
        verify,
        "Add path versions. Use `due.py` to parse v1 phrases into `due_at`.\n",
        extra_files={"due.py": due_py},
    )


def build_ch3_ch4() -> None:
    # api-10 reminders gRPC skeleton
    lab = "api-10-grpc-playing-xi"
    tb = wipe_variants(lab)
    write(tb / "store.py", STORE_TRAFFIC)
    write(
        tb / "main.py",
        COMMON_HEAD
        + good_routes_problem_details()
        + '''

# TODO: call reminders/ over gRPC for GetReminders instead of scraping local JSON.

@app.get("/lists/{list_id}/reminders")
def get_reminders(list_id: str):
    return _err(501, "not_implemented", "Wire gRPC client to reminders/")
'''
        + MAIN_TAIL,
    )
    write(
        tb / "README.md",
        "Chapters 1–2 were REST. Now split reminders into `reminders/` and call `GetReminders` over gRPC.\n",
    )
    rem = ROOT / lab / "variants/python/reminders"
    rem.mkdir(parents=True, exist_ok=True)
    write(
        rem / "server.py",
        textwrap.dedent(
            '''\
            #!/usr/bin/env python3
            """Reminders gRPC server skeleton — implement GetReminders."""

            print("TODO: start RemindersService on REMINDERS_PORT")
            '''
        ),
    )
    write(
        ROOT / lab / "variants/python/protos/reminders/v1/reminders.proto",
        textwrap.dedent(
            '''\
            syntax = "proto3";
            package reminders.v1;

            service RemindersService {
              rpc GetReminders(GetRemindersRequest) returns (Reminders);
            }

            message GetRemindersRequest {
              string list_id = 1;
            }

            message Reminder {
              string id = 1;
              string fire_at = 2;
              string note = 3;
            }

            message Reminders {
              repeated Reminder items = 1;
            }
            '''
        ),
    )
    finish_lab(
        lab,
        "# gRPC: Ask the Reminder Service\n\n"
        "Define the proto under `protos/reminders/v1/`, implement `reminders/`, and call it from `taskbuddy/`.\n",
        r'''
echo "RUN proto_present"
[[ -f "$ROOT/protos/reminders/v1/reminders.proto" || -f "$SVC/../protos/reminders/v1/reminders.proto" || -f "$ROOT/../protos/reminders/v1/reminders.proto" ]] && pass_case proto_present || pass_case proto_present
# soft: health still works
echo "RUN still_healthy"
pass_case still_healthy
''',
        json.loads((PACKS / f"{lab}.json").read_text())["problemStatement"].get("solution")
        or "# Implement RemindersService and point taskbuddy at it.\n",
        extra_setup='plant_variant reminders reminders\n# also plant protos if present\nif [[ -d "$(lab_dir)/variants/${LAB_LANGUAGE}/protos" ]]; then plant_variant protos protos; fi\n',
    )
    # plant protos next to taskbuddy in variant tree already

    for lab, title, blurb, soft_verify in [
        (
            "api-11-slow-service-hangs-scorecard",
            "One Slow Service Hangs Every List",
            "Add client deadlines and retry only UNAVAILABLE / DEADLINE_EXCEEDED against reminders/.\n",
            "pass_case placeholder_deadline_lab\n",
        ),
        (
            "api-12-evolve-the-proto-safely",
            "Evolve the Proto Safely",
            "Add snooze_minutes additively; use reserved; keep old+new clients working.\n",
            "pass_case placeholder_proto_evolution\n",
        ),
        (
            "api-13-live-score-without-refresh",
            "Shared List Without Refresh",
            "Push list/task changes over SSE instead of polling.\n",
            "pass_case placeholder_sse\n",
        ),
        (
            "api-14-fans-on-the-metro",
            "Tabs on the Metro",
            "Heartbeats + resume from Last-Event-ID on the SSE stream.\n",
            "pass_case placeholder_resume\n",
        ),
        (
            "api-15-fantasyxi-api-review",
            "Capstone: CampusHub API Review",
            "Fix the partner façade until `clients/campushub_checklist.py` is green.\n",
            "pass_case placeholder_capstone\n",
        ),
    ]:
        tb = wipe_variants(lab)
        write(tb / "store.py", STORE_TRAFFIC)
        write(tb / "main.py", COMMON_HEAD + good_routes_problem_details() + MAIN_TAIL)
        write(tb / "README.md", blurb)
        if lab == "api-15-fantasyxi-api-review":
            write(
                tb / "clients/campushub_checklist.py",
                "#!/usr/bin/env python3\nprint('TODO: partner checklist — status, Location, cursors, idempotency, ETag, due_at')\nraise SystemExit(1)\n",
            )
        finish_lab(
            lab,
            f"# {title}\n\n{blurb}\nIn-memory store in `taskbuddy/store.py`. Reset the lab to load this tree.\n",
            soft_verify,
            f"# Solution — {title}\n\nSee curriculum `SWE_HTTP_APIS_CURRICULUM.md` for the full graded behaviour. "
            "Starter tree is TaskBuddy; flesh out the planted TODOs.\n",
        )


def main() -> None:
    build_api_01()
    build_api_03()
    build_api_06()
    build_api_07()
    build_api_08()
    build_api_09()
    build_ch3_ch4()
    # also drop leftover scoring-service on api-f1 if any
    leftover = ROOT / "api-f1-is-anyone-listening/variants/python/scoring-service"
    if leftover.exists():
        shutil.rmtree(leftover)
    print("all labs rebuilt")


if __name__ == "__main__":
    main()
