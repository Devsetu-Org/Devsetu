# Software Engineering — Subtrack 2: HTTP & APIs
## TaskBuddy lab design specs

**Parent map.** [`SWE_CURRICULUM.md`](./SWE_CURRICULUM.md)  
**Shelf.** Software Engineer → HTTP & APIs (`api-`)  
**Story.** **TaskBuddy** — the same to-do app from the Git labs. Learner is Ada on the squad with Ananya (lead), Rohan, and Meera. Tasks live on a server so the website can use them from any browser. **CampusHub** is a partner (the college portal) that wants to show students' lists.

**Job.** Own the HTTP APIs the website and partners call. Start on **one backend**. A second process appears only when the track teaches service-to-service RPC.

**Stack.** Multi-language starters (exact languages can change — do not hardcode in shelf copy). **Python = FastAPI + uvicorn**; **Go = net/http**. Each lab plants one language variant per session; HTTP contracts and the grader stay the same across variants.

**One service first.** Chapters 1–3 and 5 edit a single app folder — `taskbuddy/` — that owns lists, tasks, CORS, versioning, SSE, and the partner façade. Do **not** plant microservices early; the learner is still learning HTTP.

Workspace tree (synced into the coding IDE; contents depend on `LAB_LANGUAGE`):
- `taskbuddy/` — **the only service** for api-f1…api-09, api-03, api-13…api-15 (lists + tasks + stream + partner surface)
- `reminders/` — **added in Chapter 4 only** (api-10…api-12): small gRPC server; `taskbuddy/` becomes its client

Helpers: `backend/challenges/http-apis/_lib/`. Lab numbers **659–661** (`api-f1`…`api-f3` foundations) then **640–654** (`api-01`…`api-15`).

**Grading style.** Black-box HTTP/gRPC probes + store state. Language-agnostic. Capstone runs a CampusHub checklist script.

**Auth is out of scope here.** Labs use a planted `X-User-Id` / squad identity header or a stub middleware. Real AuthN/AuthZ is Subtrack 4.

**Domain scope.** Lists have owners and members. Tasks have a title, optional due date, and done flag. No tenants, billing, or cricket jargon.

---

## Learner UX (Spark DE–shaped)

These are **code-execution labs**, not terminal-box labs like Git. The shelf panel stays Software Engineer → **HTTP & APIs**; the **workspace chrome matches Spark DE** (`spark-platform`):

| Region | Behaviour |
| --- | --- |
| **Open** | Editor-first (Monaco + file tree). Starter for the chosen language. No “SSH into a box and poke around” as the primary path. |
| **Brief (left)** | Same panel idea as Spark DE: Description · Spec (as needed) · Solution · **Run / Submissions** |
| **IDE (right)** | Action bar with **Run** and **Submit** |
| **Results drawer** | Same panel pattern as Spark DE: **Progress** · **Logs** · **Test cases** (module-specific content under those tabs) |

### Progress / Run / Submit

Mirror Spark DE’s job drawer:

1. **Waiting for resources** — queue / allocate a runner (copy can say “waiting for a free machine…”)
2. Pre-exec (install / build / start the service under test)
3. Execution (HTTP/gRPC probes, checklist scripts)
4. Post-exec / teardown
5. Checking tests
6. Passed / Failed

- **Run** — smoke / subset of checks (fast feedback while editing).
- **Submit** — full grade suite; counts as a submission; same Progress → Logs → Test cases panels.

Logs tab: runner + service stdout/stderr. Test cases tab: each probe (status code, body assertion, etc.) with pass/fail — not raw `grade.sh` only.

### Runtime note (implementation)

Target sandbox is **not** long-lived `linux` terminal (Git). Prefer a coding runtime in the family of `spark-platform` / `project`: workspace sync + ephemeral runner + Progress drawer.

**Runtime:** `sandboxType: code-lab` — `CodeLabWorkspace` (Spark DE chrome) + `/api/session/code-lab/*` jobs on the Linux-pool ephemeral runner (`projects-lab` image). Shelf `play.panelId: http-apis` unchanged.

`api-01` is on `code-lab` (admin / not finalized).

---

## Locked defaults

| Decision | Choice |
| --- | --- |
| Languages | Multi-language starters via `LAB_LANGUAGE` (set is not fixed in product copy) |
| Realtime (api-13/14) | **SSE** (WebSocket optional later; grade SSE) |
| Datastore before Databases subtrack | **SQLite** (Ch1 may use a JSON file if zero deps help) |
| API versioning (api-09) | **Path prefix** `/v1/…`, `/v2/…` |
| Panel id | `http-apis` |
| Lab numbers | 659–661 (foundations), 640–654 |
| Workspace root | `~/taskbuddy/…` (same product as Git) |
| Hosts (CORS / copy) | `api.taskbuddy.local`, `app.taskbuddy.local` |

### Dual-variant layout (every lab)

```text
backend/challenges/http-apis/<lab-id>/
  setup.sh                 # plants variants/$LAB_LANGUAGE → ~/taskbuddy/…
  grade.sh                 # HTTP probes only (no language branch required)
  variants/python/…        # broken / incomplete starter
  variants/go/…            # same behaviour, Go source
  solution/python/README.md
  solution/go/README.md
```

Pack `platformSpec`:

```json
"languages": ["python", "go"],
"defaultLanguage": "python"
```

Setup writes `/root/.lab/language` (and a runner-only `LANGUAGE` marker for Submit). Each lab ships a learner-facing `README.md` in the editor instead of showing `LANGUAGE`. The language picker chooses which `variants/$LAB_LANGUAGE` tree to load.

---

## Runtime shape

| Piece | Role |
| --- | --- |
| Workspace `taskbuddy/` | The one HTTP backend (language variant) for almost every lab |
| Workspace `reminders/` | **Chapter 4 only** — gRPC `RemindersService`; `taskbuddy/` calls it |
| Probe clients | Language-agnostic checks run on the runner after Start |
| SQLite (default) | Planted lists / tasks on the runner (same process as `taskbuddy/`) |
| `grpcurl` / planted stub | gRPC chapter |

Runner starts (or restarts) the process under edit, then hits `http://127.0.0.1:<port>/…` for grade probes. Through Chapter 3 there is nothing else to start.

---

## Chapter map

| Ch | Theme | Labs |
| --- | --- | --- |
| 1 | Your first server | api-f1 … api-f3 |
| 2 | HTTP semantics | api-01, api-02 |
| 3 | REST resource design | api-04 … api-09, then api-03 (CORS) |
| 4 | Service-to-service RPC | api-10 … api-12 |
| 5 | Realtime + capstone | api-13 … api-15 |

```text
api-f1 → api-f2 → api-f3
              ↓
        api-01 → api-02
              ↓
        api-04 → … → api-09 → api-03 (CORS)
              ↓
        api-10 → api-11 → api-12
              ↓
        api-13 → api-14 → api-15 (capstone)
```

**Stack note.** Python labs use **FastAPI + uvicorn** (`uvicorn.run(app, host="127.0.0.1", port=PORT)`). Go labs use `net/http`. Contracts and graders stay language-agnostic.

**Continuity with Git.** Same squad and product. Git planted `~/taskbuddy` on a laptop remote; here that product grows **one** HTTP server so the website can share lists across browsers. Due dates, share-with-a-friend, and reminders from Git show up as routes on that server. Reminders become a second process only when gRPC needs a client/server pair.

---

## Chapter 1 — Your first server

### Lab api-f1
**Difficulty:** L0  
**Title:** Start the TaskBuddy Server  
**Pack id:** `api-f1-is-anyone-listening`  
**Focus:** A server is a process bound to a host and port

#### SITUATION
TaskBuddy keeps every list only in the browser tab where it was typed, so Rohan's "Buy milk" never reaches Meera. The squad wants one server that holds the lists. Ananya started it in `taskbuddy/main.py` (`main.go` for Go), but it prints `not listening yet` and quits. Before any task routes, she wants a health check the website calls first: `GET /health` → **200** `{"ok": true}`.

#### PLANTED SETUP
- `taskbuddy/` only (one service). Python: FastAPI `app` exists but `main` raises `SystemExit` before `uvicorn.run`; no `/health`. Go: `os.Exit(1)` before listening; no `/health`.
- Port from `TASKBUDDY_PORT` (default 8080).

#### TASKS
1. Keep the server running and listening on `127.0.0.1` at `TASKBUDDY_PORT`.
2. Answer `GET /health` with **200** and JSON `{"ok": true}` (boolean).

#### GRADING
- Process answers on loopback.
- Health status 200 and JSON `ok: true`.

---

### Lab api-f2
**Difficulty:** L0  
**Title:** Read the Request  
**Pack id:** `api-f2-read-the-request`  
**Focus:** Method + path routing (200 / 404 / 405)

#### SITUATION
`/health` works. The website needs **GET /lists/{id}** before it can show tasks. Route on method and path against a planted JSON store (`list_hackathon`).

#### PLANTED SETUP
- Health works; list routing returns 500 / not implemented.
- Store file with one shared list.

#### TASKS
1. **GET /lists/{id}** → **200** + list JSON, or **404**.
2. **POST /lists/{id}** → **405**.
3. Unknown paths → **404**.
4. **Submit**.

#### GRADING
- Known list 200; missing 404; wrong method 405; junk path 404.

---

### Lab api-f3
**Difficulty:** L0  
**Title:** Send JSON Back  
**Pack id:** `api-f3-send-json-back`  
**Focus:** Status line + headers + JSON body

#### SITUATION
Routing works. Meera POSTs a new task to `/lists/{id}/tasks`. Parse the body, reject bad JSON with **400**, and on success return **201** with `Content-Type: application/json` and a `task` object.

#### PLANTED SETUP
- GET health + list work.
- POST `/tasks` stub returns 500; helper may omit `Content-Type`.

#### TASKS
1. Read body; parse JSON (**400** if malformed).
2. Valid non-empty `title` → persist task → **201** + `{"task": …}`.
3. Set **Content-Type: application/json**.
4. **Submit**.

#### GRADING
- 201 + JSON content-type; body has task with title; persisted on GET list; bad JSON → 400.

---

## Chapter 2 — HTTP semantics

### Lab api-01
**Difficulty:** L0  
**Title:** "Saved" but the Task Is Gone  
**Focus:** HTTP status codes mean what the client thinks they mean

#### SITUATION
Meera's website shows a green "Saved" after every click. On flaky college Wi-Fi she added "Submit assignment", saw Saved, then lost signal. When she opened the list later, that task was missing — and she had already closed the laptop.

Ananya traced it: the TaskBuddy server returns **200** even when the insert fails (validation error, unknown list, server error). The app treats any 2xx as success and never retries. Fix the handlers so status codes tell the truth.

#### PLANTED SETUP
- `taskbuddy/` running with `POST /lists/{id}/tasks` that always returns 200 with a body that looks like success.
- Planted list `list_hackathon` with a few open tasks.
- Test clients in `~/taskbuddy/clients/status_probe.py` hitting success, not-found list, empty title, and a forced DB failure path.
- Broken code marked `# TODO(api-01)` in the tasks route.

#### TASKS
1. Map which outcomes should be 2xx vs 4xx vs 5xx for creating a task.
2. On success: **201** (or 200 if the team standard is "upsert") with the created task JSON.
3. Unknown list → **404**. Validation failure (empty title, list archived) → **422**. Unexpected server error → **500** (not 200).
4. Leave response bodies coherent with the status (no `"ok": true` on failures).
5. Run the status probe; submit.

#### GRADING
- Probe matrix: success → 2xx create; missing list → 404; bad body → 422; injected failure → 5xx.
- No success-shaped body on 4xx/5xx.
- Valid task persists and is returned by `GET /lists/{id}/tasks`.

#### LEARNING OBJECTIVES
- Status codes are part of the API contract, not decoration.
- Clients (and retries) key off the status line.

#### IMPLEMENTATION NOTES
- FastAPI: raise `HTTPException` or return `JSONResponse` with explicit status.
- Prefer 201 + `Location` habit early; api-02 grades `Location` properly.

---

### Lab api-02
**Difficulty:** L1  
**Title:** Headers the App Depends On  
**Focus:** `Content-Type`, `Accept`, `Location`

#### SITUATION
Rohan hooked the new "New list" form on the website to the TaskBuddy server. Create-list "succeeds" in the UI but the form never navigates to the new list — it expects a `Location` header. The website also sends `Accept: application/json` and sometimes gets HTML error pages. One campus partner still posts `text/plain` by mistake and gets a 200 with garbage.

Make responses honest about content type, honour `Accept` where it matters, and return `Location` on create.

#### PLANTED SETUP
- `POST /lists` creates a list but returns 200 with no `Location`.
- Error paths return `text/html` bodies.
- `GET /lists/{id}` ignores `Accept`.
- Seeded owner `user_ada` already in the store.

#### TASKS
1. Successful `POST /lists` → **201** + `Location: /lists/{id}` (+ JSON body).
2. JSON endpoints set `Content-Type: application/json`.
3. If `Accept` cannot be satisfied → **406** (planted test sends `Accept: application/xml` on a JSON-only route).
4. Reject clearly wrong `Content-Type` on write routes with **415** where appropriate.
5. Submit.

#### GRADING
- Create returns 201 + `Location` matching the new id.
- Error responses are JSON with `application/json`.
- `Accept: application/xml` → 406 on the planted route.
- Wrong `Content-Type` on POST → 415.

#### LEARNING OBJECTIVES
- Headers are how clients discover the next URL and parse the body.
- Content negotiation is a real contract, even if most apps only speak JSON.

---

## Chapter 3 — REST resource design

### Lab api-04
**Difficulty:** L1  
**Title:** Design the Lists Resource  
**Focus:** Resource routes, verbs, 201/404/409/422

#### SITUATION
The squad needs a clean lists API. Ananya wrote a half-spec on the whiteboard; the current handlers are a mess of `/createList` and `/update`. Implement a small REST surface for one user's lists.

#### PLANTED SETUP
- Empty or stub routes under `taskbuddy/`.
- Seeded owner `user_ada` with two lists.
- Spec card in `~/ticket/TASK.md` (session-stable ids).

#### RESOURCE CONTRACT
| Method | Path | Success | Notes |
| --- | --- | --- | --- |
| `GET` | `/users/{user_id}/lists` | 200 list | Filter later (api-06) |
| `POST` | `/users/{user_id}/lists` | 201 + Location | body: name |
| `GET` | `/lists/{id}` | 200 / 404 | |
| `PATCH` | `/lists/{id}` | 200 | name only while list is `active` |
| `POST` | `/lists/{id}/archive` | 200 | → status `archived` |

#### TASKS
1. Implement the table above.
2. Unknown ids → **404**. Invalid body (empty name) → **422**.
3. `PATCH` or archive after the list is already **archived** → **409**.
4. Duplicate list name for the same owner → **409**.
5. Do not invent RPC-style paths (`/createList`).
6. Submit.

#### GRADING
- Happy-path create/read/list/patch/archive.
- 404 / 422 / 409 cases from the probe set.
- No leftover RPC paths required by tests (tests call REST only).

#### LEARNING OBJECTIVES
- Resources + verbs beat ad-hoc RPC URLs for public HTTP APIs.
- **409** encodes domain conflicts, not just "bad JSON".

---

### Lab api-05
**Difficulty:** L1  
**Title:** Errors the App Can Act On  
**Focus:** RFC 9457 Problem Details

#### SITUATION
When Meera tries to add a task with an empty title, the API returns `{"error":"bad"}`. The website cannot tell whether to undo, wait, or show a field error. Return Problem Details so the website can show a real message and an error code.

#### PLANTED SETUP
- `POST /lists/{id}/tasks` validates but returns opaque errors.
- Cases: unknown list, empty title, list archived, title too long.

#### TASKS
1. Error responses use `Content-Type: application/problem+json`.
2. Body includes at least: `type` (URI or tag), `title`, `status`, `detail`, and a stable `code` (e.g. `title_empty`).
3. Success paths unchanged.
4. Detail text must be specific enough to mention the field name where relevant.
5. Submit.

#### GRADING
- Each planted failure → correct status + problem+json + expected `code`.
- No bare `{"error":"bad"}` on those paths.
- Success still JSON (not problem+json).

#### LEARNING OBJECTIVES
- Machine-readable error codes + human `detail`.
- Problem Details as the shared error shape for the rest of the track.

---

### Lab api-06
**Difficulty:** L1  
**Title:** Paging a List That Keeps Growing  
**Focus:** Cursor pagination vs offset

#### SITUATION
Meera's "Everything" view uses `?page=2&limit=20`. While she scrolls, friends add tasks to the shared list — she sees duplicates and skips. Switch list tasks to **cursor** pagination.

#### PLANTED SETUP
- Offset paging implemented and wrong under concurrent inserts.
- Grader inserts tasks between page fetches to prove the bug, then re-runs after the fix.
- Sort key: `created_at`, `id`.

#### TASKS
1. `GET /lists/{id}/tasks?limit=&cursor=` returns `{ items, next_cursor }`.
2. Omit `next_cursor` (or null) on the last page.
3. Stable order; no duplicates across pages when rows are inserted behind the cursor.
4. Invalid cursor → **400** or **422** with Problem Details.
5. Submit.

#### GRADING
- Walk all pages; union of ids == full set; no duplicates.
- Concurrent-insert probe: no dupes/skips with cursors.
- Offset-only solutions fail the concurrent probe.

#### LEARNING OBJECTIVES
- Offset pages drift under writes; cursors key off a sort position.
- API returns an opaque cursor, not a raw SQL offset.

---

### Lab api-07
**Difficulty:** L2  
**Title:** The Task Added Twice  
**Focus:** Idempotency keys on `POST /tasks`

#### SITUATION
On flaky college Wi-Fi the website retries `POST /tasks` when the response is slow. Last week "Submit assignment" was stored twice — Meera's "open tasks" count was wrong all day. Accept `Idempotency-Key` and replay the first response without inserting again.

#### PLANTED SETUP
- `POST /lists/{id}/tasks` always inserts.
- `web_sim.py` sends the same task twice with the same key, and once with a different key.
- Storage for keys can be SQLite table or Redis if present; in-memory is OK if process stays up for the grade run.

#### TASKS
1. Require or honour `Idempotency-Key` on task create (lab requires the header).
2. First request inserts and stores status + body for that key (scoped to user/list).
3. Replay with same key + same body → same status/body, **no second row**.
4. Same key + different body → **409** conflict.
5. Missing key → **400** / **422**.
6. Submit.

#### GRADING
- Double POST same key → one task row; identical responses.
- Different key → two rows.
- Key reuse with different payload → 409.
- Open-task count matches one create, not two.

#### LEARNING OBJECTIVES
- At-least-once clients need server-side idempotency for non-safe methods.
- Stored response replay beats "check if title exists" alone when payloads differ.

#### THREAD
Returns in `async-06`, `event-07`.

---

### Lab api-08
**Difficulty:** L2  
**Title:** Two Friends, One List  
**Focus:** ETag + `If-Match` → 412

#### SITUATION
Ananya and Rohan both open the shared "Hackathon prep" list, rename it and change the description, and save. Last write wins; the other change vanishes. Add optimistic concurrency with ETags.

#### PLANTED SETUP
- `GET /lists/{id}` returns list JSON without ETag.
- `PATCH` always overwrites.
- Two-writer probe: GET → PATCH A → PATCH B with stale tag.

#### TASKS
1. `GET` (and successful `PATCH`) return `ETag` (strong opaque tag from version/updated_at).
2. `PATCH` without `If-Match` → **428** (or lab standard: require header → 400); pick one and document in TASK.md — **prefer 428**.
3. `If-Match` stale → **412**, no write.
4. Matching `If-Match` → apply patch, new ETag.
5. Submit.

#### GRADING
- Stale If-Match does not change stored name/description.
- Fresh If-Match updates and rotates ETag.
- Concurrent probe: exactly one of two conflicting writes lands; the other is 412.

#### LEARNING OBJECTIVES
- Optimistic locking over HTTP.
- 412 Precondition Failed as the conflict signal.

#### THREAD
Returns in Databases concurrency labs (row locks / version column).

---

### Lab api-09
**Difficulty:** L2  
**Title:** `due: "tomorrow 5pm"` Is Not a Date  
**Focus:** API versioning + deprecation

#### SITUATION
v1 exposes `due` as free text (`"tomorrow 5pm"`). Reminder math cannot sort or compare those strings. v2 must expose `due_at` as an ISO-8601 timestamp. Old website builds stay in use for months — both versions must work, with deprecation on v1.

#### PLANTED SETUP
- Single unversioned response with string `due`.
- Planted v1 and v2 clients.
- Task with due text that maps to a known timestamp in the grader.

#### TASKS
1. Version via path (`/v1/...`, `/v2/...`) **or** `Accept` / `API-Version` header — choose one style and stick to it in the service.
2. v1: still returns `due` (string) **and** sends deprecation headers (`Deprecation`, `Sunset` or `Link` to docs).
3. v2: returns `due_at` (ISO-8601 string / timestamptz JSON); no free-text due as the primary field.
4. Unknown version → **400** / **404**.
5. Submit.

#### GRADING
- v1 client still parses; deprecation headers present.
- v2 client sees `due_at`; same underlying task state.
- Both hit the same store.

#### LEARNING OBJECTIVES
- Additive versioning and honest deprecation.
- Domain values that look casual in the UI are often typed fields in the API.

#### THREAD
Databases "Ship a Migration Safely" renames the column while the old app is still running.

---

### Lab api-03
**Difficulty:** L1  
**Title:** Let the Website Call the API  
**Focus:** CORS (origins, preflight, credentials) without `*`

#### SITUATION
The TaskBuddy website ships at `https://app.taskbuddy.local`. The API is at `https://api.taskbuddy.local`. Browsers block the XHR. Someone "fixed" it in staging with `Access-Control-Allow-Origin: *` and cookies broke. Configure CORS properly for the app origin (and only that origin in this lab). Sits at the end of REST design — you already have a browser-facing resource to protect.

#### PLANTED SETUP
- `taskbuddy/` with no CORS (or broken `*`).
- Planted browser-like probe using OPTIONS preflight + credentialed GET.
- Allowed origin constant expected: `https://app.taskbuddy.local`.

#### TASKS
1. Allow the app origin only (not `*` when credentials are used).
2. Handle **OPTIONS** preflight for `GET`/`POST` used by the website.
3. Allow credentials; reflect the right `Allow-Headers` / `Allow-Methods`.
4. Confirm a random origin is denied.
5. Submit.

#### GRADING
- Preflight from app origin → 204/200 with correct ACAO, ACC, ACM, ACH.
- Credentialed GET from app origin succeeds with ACAO = exact origin.
- Origin `https://evil.test` gets no permissive ACAO.
- `*` + `Allow-Credentials: true` together must not pass.

#### LEARNING OBJECTIVES
- CORS is a browser rule; `curl` will not teach it.
- Credentials forbid wildcard origins.

---

## Chapter 4 — Service-to-service RPC

**Why a second service now.** Chapters 1–3 stayed on one `taskbuddy/` process on purpose. gRPC needs a client and a server — so api-10 introduces a small `reminders/` process and turns `taskbuddy/` into its client. After Chapter 4, realtime (Ch5) goes back to editing `taskbuddy/` alone.


### Lab api-10
**Difficulty:** L1  
**Title:** gRPC: Ask the Reminder Service  
**Focus:** Proto + unary RPC

#### SITUATION
Until now everything lived in **one** TaskBuddy server. Reminders are getting chatty, so the squad is splitting them into a small **`reminders/`** process. Today `taskbuddy/` still scrapes `GET /lists/{id}/reminders` JSON from itself (or a stub) and that breaks whenever the reminder shape changes. Define a gRPC contract and implement `GetReminders` — this is the first time the track has two processes.

#### PLANTED SETUP
- New `reminders/` folder: reminder data + empty gRPC server skeleton.
- `taskbuddy/` has a client TODO calling gRPC (still the same app the learner has been editing).
- `protoc` / `grpc_tools` available on the box.
- Expected proto path: `~/taskbuddy/protos/reminders/v1/reminders.proto`.

#### TASKS
1. Define `RemindersService` with `GetReminders(GetRemindersRequest) returns (Reminders)`.
2. Request: `list_id` (or `task_id`). Response: reminder rows with id, fire_at, and a note; leave room for fields you will extend in api-12 (e.g. snooze).
3. Implement the server in `reminders/`; point `taskbuddy/` at it as the client.
4. Prove with `grpcurl` or a `taskbuddy/` path that uses the client.
5. Submit.

#### GRADING
- Server serves the RPC; response matches seeded reminders.
- `taskbuddy/` no longer depends on the fragile REST scrape for reminders (probe checks gRPC path used).
- Proto files present and generated stubs used (not hand-rolled wire).

#### LEARNING OBJECTIVES
- Contracts for service-to-service calls.
- Unary RPC basics.

---

### Lab api-11
**Difficulty:** L2  
**Title:** One Slow Service Hangs Every List  
**Focus:** Deadlines, retryable status codes

#### SITUATION
When `reminders/` slows down, every list screen in `taskbuddy/` hangs until the gateway times out. Add client deadlines and retry **only** retryable failures. Do not retry a clean `NOT_FOUND`.

#### PLANTED SETUP
- `reminders/` chaos flag: sleep N seconds or return `UNAVAILABLE` / `NOT_FOUND`.
- `taskbuddy/` gRPC client with no deadline (or deadline >> gateway).
- Probe: slow once then OK; permanent not found; unavailable thrice then OK.

#### TASKS
1. Client deadline budget (e.g. 200–500ms for this lab) on `GetReminders`.
2. On deadline exceeded, fail fast with a clear error on the list HTTP path (504/503) — do not hang.
3. Retry policy: retry `UNAVAILABLE` / `DEADLINE_EXCEEDED` with capped attempts + jitter; **never** retry `NOT_FOUND`.
4. Submit.

#### GRADING
- Slow upstream → `taskbuddy/` returns error within budget (wall clock assertion).
- `NOT_FOUND` → single attempt.
- `UNAVAILABLE` then success → eventually 200; attempt count ≤ max.

#### LEARNING OBJECTIVES
- Deadlines are contagious; unbounded waits poison the list path.
- Not every error is retryable.

#### THREAD
Returns in `async-04`, `event-07`.

---

### Lab api-12
**Difficulty:** L2  
**Title:** Evolve the Proto Safely  
**Focus:** Field numbers, `reserved`, additive changes

#### SITUATION
Product wants `snooze_minutes` and later renames a field. A bad proto change already shipped once and crashed old website builds. Evolve the contract so old and new clients work; reserve deleted field numbers.

#### PLANTED SETUP
- v1 proto without snooze (or with a field to deprecate).
- Old client binary / grpcurl script pinned to previous field set.
- New client expects `snooze_minutes`.
- A **wrong** patch in `~/ticket/bad-proto.diff` shows what not to do (reuse field numbers).

#### TASKS
1. Add `snooze_minutes` additively (new field number).
2. If removing/renaming an old field, use `reserved` and `obsolete` options as appropriate — do not reuse numbers.
3. Old client still parses Reminders; new client sees snooze.
4. Short note in `~/answers/proto-evolution.md`: what would break if you reused field `3`.
5. Submit.

#### GRADING
- Old + new client probes both pass against one server.
- Proto contains `reserved` if a field was removed.
- Answer file mentions wire compatibility / field number reuse.

#### LEARNING OBJECTIVES
- Protobuf compatibility rules beat "just rename it".
- Additive evolution is the default.

---

## Chapter 5 — Realtime + capstone

### Lab api-13
**Difficulty:** L1  
**Title:** Shared List Without Refresh  
**Focus:** SSE or WebSocket push

#### SITUATION
The website polls `GET /lists/{id}/tasks` every second while friends edit a shared list. On a busy class list the API tier burns CPU before the database does. Push each change to subscribers instead.

#### PLANTED SETUP
- Polling client + list simulator adding/ticking tasks every few seconds.
- `taskbuddy/` has stub `/stream` (or `/ws`) route.
- Lab allows **either** SSE **or** WebSocket; TASK.md picks one to grade (recommend **SSE** for simplicity; WS OK if tests abstract).

#### TASKS
1. Client connects to a live stream for `list_id`.
2. When a task is created or updated (simulator or POST), subscribers receive an event with task id + list snapshot fields.
3. Unknown list → connection rejected with clear error.
4. Polling endpoint may remain but stream must work without polling.
5. Submit.

#### GRADING
- Subscriber receives N events as simulator writes; payloads include monotonic event / task ids.
- No connection → no requirement to poll for the grade path.
- Wrong list id fails cleanly.

#### LEARNING OBJECTIVES
- Push beats poll for shared live state.
- Stream is scoped per list.

#### THREAD
Pub/sub labs rebuild this across three replicas with a backplane.

---

### Lab api-14
**Difficulty:** L2  
**Title:** Tabs on the Metro  
**Focus:** Heartbeats, reconnect, resume from last event id

#### SITUATION
Students on trains lose connectivity in tunnels and their browser tabs miss shared-list updates. On reconnect the UI should catch up from the last event they saw — not reset the whole list and not duplicate events.

#### PLANTED SETUP
- Stream from api-13 working.
- `clients/metro_tab.py` drops the connection mid-session and reconnects with `Last-Event-ID` / `?after=event_id`.
- Optional heartbeat gap detection.

#### TASKS
1. Server sends periodic heartbeats (SSE comment / WS ping).
2. Each event has a stable id.
3. Reconnect with last id resumes **forward only**; no dupes of already-seen events.
4. If the id is too old / unknown, either replay from a safe snapshot or return an error asking for a full snapshot — document behaviour; grader expects catch-up of missed events for ids still in the buffer/log.
5. Submit.

#### GRADING
- Kill connection, emit 3 events, reconnect → those 3 delivered once.
- Heartbeat observed within timeout.
- Full-duplicate replay of the entire list on reconnect fails the grade.

#### LEARNING OBJECTIVES
- Resume tokens / event ids.
- Heartbeats detect half-dead connections.

---

### Lab api-15
**Difficulty:** L2  
**Title:** Capstone: CampusHub API Review  
**Focus:** Integration checklist across Ch1–Ch3 (and light Ch4/Ch5)

#### SITUATION
**CampusHub** (the college portal) goes live next week. Their checklist failed against our public lists/tasks API: wrong statuses, missing `Location`, offset paging bugs, double-created tasks on retry, free-text due dates, weak errors. Fix the **partner-facing** surface until `campushub_checklist.py` is green.

This is not a greenfield rewrite — it's a broken partner façade on the same `taskbuddy/` server (or a thin `partner/` surface in that tree) with planted regressions covering earlier labs.

#### PLANTED SETUP
- Checklist script covering:
  - Status codes on create/fail (api-01)
  - `Location` + JSON content-type (api-02)
  - Problem Details on domain errors (api-05)
  - Cursor pagination under inserts (api-06)
  - Idempotent `POST /tasks` (api-07)
  - ETag / If-Match on list patch (api-08)
  - v2 `due_at` (api-09)
- Optional smoke: reminders via gRPC or REST equivalent; one live-stream event.
- CORS not required for CampusHub (server-to-server) — skip api-03.

#### TASKS
1. Run `~/taskbuddy/clients/campushub_checklist.py`; read the failure report.
2. Fix the partner API until the checklist exits 0.
3. Do not weaken tests (no editing the checklist unless TASK.md allows fixtures only).
4. Submit.

#### GRADING
- Checklist exit 0.
- Spot checks: one task with retries → single row; v2 due encoding; stale If-Match → 412.

#### LEARNING OBJECTIVES
- Partner APIs are graded by behaviour across many contracts at once.
- Regressions cluster around status, idempotency, paging, and versioning.

---

## Pack / copy conventions (when implementing)

Mirror Git lab voice (see `.cursor/rules/git-lab-situations.mdc`), adapted for TaskBuddy:

- **SITUATION** then **YOUR TASK** — no command spoilers in tasks.
- Cast: Ada (learner), Ananya (lead), Rohan, Meera, CampusHub (partner). Client is the **website**.
- Backtick paths, headers, list/task ids; bold sparingly for product emphasis.
- Overview/brief align with Situation in one or two sentences.
- Hints may name tools (`curl`, `grpcurl`, header names); tasks state outcomes.
- Prefer everyday words (list, task, website, browser) over phone / mobile-app / tenants / staging / deploy jargon.

### Suggested pack ids

Keep existing file ids until a rename pass; shelf titles should match the TaskBuddy titles above.

| Lab | Pack id slug (current file) | Target title |
| --- | --- | --- |
| api-f1 | `api-f1-is-anyone-listening` | Start the TaskBuddy Server |
| api-f2 | `api-f2-read-the-request` | Read the Request |
| api-f3 | `api-f3-send-json-back` | Send JSON Back |
| api-01 | `api-01-saved-but-the-ball-is-gone` | "Saved" but the Task Is Gone |
| api-02 | `api-02-headers-the-app-depends-on` | Headers the App Depends On |
| api-03 | `api-03-let-the-fan-website-call-the-api` | Let the Website Call the API |
| api-04 | `api-04-design-the-matches-resource` | Design the Lists Resource |
| api-05 | `api-05-errors-a-scorer-can-act-on` | Errors the App Can Act On |
| api-06 | `api-06-paging-fixtures-that-keep-changing` | Paging a List That Keeps Growing |
| api-07 | `api-07-the-four-counted-twice` | The Task Added Twice |
| api-08 | `api-08-two-organisers-one-fixture` | Two Friends, One List |
| api-09 | `api-09-overs-is-not-a-number` | `due: "tomorrow 5pm"` Is Not a Date |
| api-10 | `api-10-grpc-playing-xi` | gRPC: Ask the Reminder Service |
| api-11 | `api-11-slow-service-hangs-scorecard` | One Slow Service Hangs Every List |
| api-12 | `api-12-evolve-the-proto-safely` | Evolve the Proto Safely |
| api-13 | `api-13-live-score-without-refresh` | Shared List Without Refresh |
| api-14 | `api-14-fans-on-the-metro` | Tabs on the Metro |
| api-15 | `api-15-fantasyxi-api-review` | Capstone: CampusHub API Review |

`play.domainId`: `software-engineer`. `play.panelId`: `http-apis`.

---

## What "done" means for this subtrack

- [x] Dual-language contract + locked defaults (this doc)
- [x] TaskBuddy reskin of lab specs (Situation / Tasks / Grading)
- [x] Pack titles + descriptions aligned to this doc
- [ ] Starters / graders / solutions reskinned (single `taskbuddy/`; `reminders/` only in Ch4; no cricket paths)
- [ ] Optional blogs (HTTP status, idempotency, cursors, gRPC, realtime)
