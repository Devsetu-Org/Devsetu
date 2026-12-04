# Software Engineering — Subtrack 2: HTTP & APIs
## TravelBuddy lab design specs

**Parent map.** [`SWE_CURRICULUM.md`](./SWE_CURRICULUM.md)  
**Lab guide (problem statements + learning intentions).** [`SWE_HTTP_APIS_LAB_GUIDE.md`](./SWE_HTTP_APIS_LAB_GUIDE.md)  
**Shelf.** Software Engineer → HTTP & APIs (`api-`)  
**Story.** **TravelBuddy** — a travel companion the learner builds (trips, day stops, a light profile). The **frontend** talks to a **backend** (the main service for the project). Trips and stops live on that server so the frontend can use them. Git labs stay on TaskBuddy / the squad; this module starts a fresh product. Tell every lab from **your** seat — no remote teammate cast. Do **not** narrate "only on your machine" or "unpublished". (Later partner / capstone copy may still say CampusHub until Chapter 4 is reskinned.)

**Job.** Own the HTTP APIs the frontend (and later partners) call. Start on **one backend**. A second process appears only when the track teaches service-to-service RPC.

**Stack.** **Python = FastAPI + uvicorn**. HTTP contracts and the grader stay language-agnostic for future starters, but learners edit Python today.

**One service first.** Chapters 1, 2 and 4 edit a single app folder — `travelbuddy/` — that owns trips, stops, CORS, versioning, SSE, and the partner façade. Do **not** plant microservices early; the learner is still learning HTTP.

Workspace tree (synced into the coding IDE; contents depend on `LAB_LANGUAGE`):
- `travelbuddy/` — **the only service** for Chapters 1–4 (REST + SSE + capstone)
- `notes/` — reserved for a later Explore slice (gRPC/GraphQL); **not on the shelf for now**.

Helpers: `backend/challenges/http-apis/_lib/`. Lab numbers **658** (`api-00`), **659–662** (`api-f1`…contract…`api-f3`), then **640+** (`api-01`, `api-04`, `api-06`…). Shelf Ch1: `api-00` → listen → OpenAPI contract → trips → stops → honesty → Problem Details. CORS (`api-03`) moves to Auth (Ch4). Explore gRPC/GraphQL dropped from the shelf for now.

**Grading style.** Black-box HTTP/gRPC probes + store state. Language-agnostic. Capstone runs a partner checklist script.

**Auth lives in Chapter 4 of this subtrack** (login, credentialed CORS, ownership, CSRF, stream auth). Until those packs ship, earlier labs may use a planted `X-User-Id` / identity stub.

**Domain scope.** Trips have a name (and later status / description). Stops have a date and place (one stop per trip per date). Profile has `display_name`. No tenants, billing, or cricket jargon.

---

## Learner UX (Spark DE–shaped)

These are **code-execution labs**, not terminal-box labs like Git. The shelf panel stays Software Engineer → **HTTP & APIs**; the **workspace chrome matches Spark DE** (`spark-platform`):

| Region | Behaviour |
| --- | --- |
| **Open** | Editor-first (Monaco + file tree). Starter for the chosen language. No “SSH into a box and poke around” as the primary path. |
| **Brief (left)** | Same panel idea as Spark DE: Description · Spec (as needed) · Solution · **Submissions** |
| **IDE (right)** | Action bar with **Submit** (no separate Run — verify is the grade path for now) |
| **Results drawer** | Same panel pattern as Spark DE: **Progress** · **Logs** · **Test cases** (module-specific content under those tabs) |

### Progress / Submit

Mirror Spark DE’s job drawer:

1. **Waiting for resources** — queue / allocate a runner (copy can say “waiting for a free machine…”)
2. Pre-exec (install / build / start the service under test)
3. Execution (HTTP probes, checklist scripts)
4. Post-exec / teardown
5. Checking tests
6. Passed / Failed

- **Submit** — full grade suite; counts as a submission; Progress → Logs → Test cases panels.
- A separate **Run** (smoke / live server) is deferred until it is a real different job, not a non-counting twin of Submit.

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
| Datastore before Databases subtrack | **In-memory** (`travelbuddy/db.py` in Ch1; `travelbuddy/store.py` in Ch2). Databases subtrack adds Postgres later. |
| API versioning (api-09) | **Path prefix** `/v1/…`, `/v2/…` |
| Panel id | `http-apis` |
| Lab numbers | 659–661 (foundations), 640–654 |
| Workspace root | `travelbuddy/…` in the code-lab IDE |
| Hosts (CORS / copy) | Frontend `http://localhost:5173`, API `http://localhost:8080` |

### Dual-variant layout (every lab)

```text
backend/challenges/http-apis/<lab-id>/
  setup.sh                 # plants variants/$LAB_LANGUAGE → ~/travelbuddy/…
  grade.sh                 # HTTP probes only (no language branch required)
  variants/python/…        # broken / incomplete starter
  solution/python/README.md
```

Pack `platformSpec`:

```json
"languages": ["python"],
"defaultLanguage": "python"
```

Setup writes `/root/.lab/language` (and a runner-only `LANGUAGE` marker for Submit). Each lab ships a learner-facing `README.md` in the editor instead of showing `LANGUAGE`. The language picker chooses which `variants/$LAB_LANGUAGE` tree to load.

---

## Runtime shape

| Piece | Role |
| --- | --- |
| Workspace `travelbuddy/` | The one HTTP backend (language variant) for almost every lab |
| Workspace `notes/` | Later Explore only (not on shelf yet) |
| Probe clients | Language-agnostic checks run on the runner after Start |
| In-memory store | `travelbuddy/db.py` / `store.py` in the same process — planted seed trips; lost on restart |
| `grpcurl` / planted stub | gRPC chapter |

Runner starts (or restarts) the process under edit, then hits `http://127.0.0.1:<port>/…` for grade probes. Through Chapter 2 there is nothing else to start.

---

## Chapter map

| Ch | Theme | Labs |
| --- | --- | --- |
| 1 | From HTTP to REST APIs | api-00, api-f1, api-f1-design-the-contract, api-f2, api-f3, api-01, api-04 |
| 2 | Local Chaos While Developing | api-06, api-07, api-05 (rate limit, pack planned), api-08, api-09 |
| 3 | Live Tabs Without Refresh | api-13, api-14 |
| 4 | Who Is Asking | api-16, api-03, api-17, api-19, api-18 (most packs planned) |
| 5 | Friend App Checklist | api-15 |

Explore gRPC/GraphQL (`api-10`…`api-12`) stays **off the shelf**.

```text
api-00 → api-f1 → contract → api-f2 → api-f3 → api-01 → api-04
                              ↓
api-06 → api-07 → api-05 → api-08 → api-09   (Ch2: chaos + rate limit)
                              ↓
api-13 → api-14                              (Ch3: SSE)
                              ↓
api-16 → api-03 → api-17 → api-19 → api-18   (Ch4: Auth)
                              ↓
api-15                                       (Ch5: friend-app checklist)
```

**Stack note.** Labs use **FastAPI + uvicorn** (`uvicorn.run(app, host="127.0.0.1", port=PORT)`). `api-00` is a linux-box curl investigation (no TravelBuddy code yet).

**Continuity with Git.** Git stays TaskBuddy + the squad. Module 2 is a new product: **you** build TravelBuddy's backend for your own frontend.

### Design rules for Chapters 1–2 (REST)

- **Raw HTTP first (`api-00`).** Curl a black-box server; Investigation tab. No REST yet.
- **Contract before implement.** `api-f1-design-the-contract` writes `travelbuddy/openapi.yaml`. api-f2 / api-f3 implement against that file.
- **REST is named lightly in api-f2.** Listen lab is process + health only. api-f2 gets one or two plain lines: backend is a REST API; `GET` / `POST` / `PATCH` / `DELETE` do different operations.
- **Routes are built in two steps.** api-f2 builds **trips** only. api-f3 adds **stops** and **profile**.
- **Honesty uses Investigation + fixes.** api-01 records simulator findings, then patches lying handlers.
- **Problem Details in api-04.** CORS stays on `api-03` but ships in the Auth chapter after login — not in Ch1.
- **Every lab after api-f3 is an incident with several connected faults.** Planted clients in `travelbuddy/clients/`.

---

## Chapter 1 — From HTTP to REST APIs

**Shelf blurb.** Raw HTTP → listen → OpenAPI contract → trips + stops → honesty → Problem Details.

See [`SWE_HTTP_APIS_LAB_GUIDE.md`](./SWE_HTTP_APIS_LAB_GUIDE.md) for full problem statements. Pack ids: `api-00-say-it-in-http`, `api-f1-is-anyone-listening`, `api-f1-design-the-contract`, `api-f2-read-the-request`, `api-f3-check-ins-and-profile`, `api-01-saved-but-the-ball-is-gone`, `api-04-problem-details-everywhere`.

### Lab api-f1
**Difficulty:** L0  
**Title:** Start the TravelBuddy Server  
**Pack id:** `api-f1-is-anyone-listening`  
**Focus:** A server is a process bound to a host and port

#### SITUATION
You're building **TravelBuddy**. The frontend will talk to a backend — and this backend is the main service for the project. First job: a basic backend server — a process that stays up and listens for requests from the frontend. There is a starter in `travelbuddy/main.py`, but it prints `not listening yet` and quits. For this lab, get that process running and answering, including a simple health check so you can tell the backend is listening: `GET /health` → **200** `{"ok": true}`.

#### PLANTED SETUP
- `travelbuddy/` only (one service). FastAPI `app` exists but `main` raises `SystemExit` before `uvicorn.run`; no `/health`.
- Port from `TRAVELBUDDY_PORT` (default 8080).

#### TASKS
1. Keep the server running and listening on `127.0.0.1` at `TRAVELBUDDY_PORT`.
2. Answer `GET /health` with **200** and JSON `{"ok": true}`.

#### GRADING
- Process answers on loopback.
- Health status 200 and JSON `ok: true`.

---

### Lab api-f2
**Difficulty:** L1  
**Title:** Build the Trips API  
**Pack id:** `api-f2-read-the-request`  
**Focus:** First REST piece — trips only, small codebase

#### SITUATION
The server is up. Now the frontend needs something to call — start with **trips**. Backend is a REST API; `GET` / `POST` / `PATCH` / `DELETE` do different operations. Status codes matter because the frontend branches on them — **201** → Saved, **404** → Not found, **422** → fix this field. Small tree: `main.py`, `db.py`, `trips.py`. Stops and profile wait for the next lab.

#### PLANTED SETUP
- `/health` works. `db.py` has trip helpers + seed `trip_goa`, `trip_himalaya`. `trips.py` stubs return 500.
- Route table in `travelbuddy/README.md` (trips only).

#### RESOURCE CONTRACT
| Method | Path | Success | Errors |
| --- | --- | --- | --- |
| `GET` | `/trips` | **200** `{"items": [...]}` | |
| `POST` | `/trips` | **201** + `Location: /trips/{id}` | **422** empty name · **409** duplicate name |
| `GET` | `/trips/{id}` | **200** | **404** |
| `PATCH` | `/trips/{id}` | **200** (`name`) | **404** · **422** · **409** |
| `DELETE` | `/trips/{id}` | **204** | **404** |

#### TASKS
1. Implement the trip routes from the table.
2. Return the status codes and `Location` headers named above.
3. Persist every change.

#### GRADING
- Contract walk: create → read → rename → list → delete; error matrix 400 / 404 / 405 / 409 / 422.

---

### Lab api-f3
**Difficulty:** L1  
**Title:** Add Stops and Profile  
**Pack id:** `api-f3-check-ins-and-profile`  
**Focus:** Second REST piece — stops + profile

#### SITUATION
Trips already work. Add **stops** (one place per trip per date) and a small **profile** (`display_name`). New rows are in `travelbuddy/README.md`. Helpers are in `db.py`; implement `stops.py` and `profile.py`.

#### PLANTED SETUP
- Working `trips.py`. Stub `stops.py` and `profile.py`. Full helpers in `db.py`.

#### RESOURCE CONTRACT (new)
| Method | Path | Success | Errors |
| --- | --- | --- | --- |
| `GET` | `/trips/{id}/stops` | **200** `{"items": [...]}` | **404** |
| `POST` | `/trips/{id}/stops` | **201** + `Location: /stops/{id}` | **404** · **422** · **409** duplicate date |
| `DELETE` | `/stops/{id}` | **204** | **404** |
| `GET` | `/profile` | **200** | |
| `PATCH` | `/profile` | **200** | **422** empty display name |

#### TASKS
1. Implement stop routes.
2. Implement profile routes.
3. Keep trip routes working.

#### GRADING
- Stop create / duplicate **409** / list / delete; profile get / patch; trips regression.

---

### Lab api-01
**Difficulty:** L1  
**Title:** Find Why Saved Stops Disappear  
**Pack id:** `api-01-saved-but-the-ball-is-gone` (repurposed; folds in old api-02)  
**Focus:** Debugging an API that lies — status codes, headers, content types

#### SITUATION
You tried the frontend against your API. It said **Saved** five times; two stops never existed. A new trip opened a blank page — no `Location` header. And a shortcut create path let a stop land in a way the route table never allowed.

Every route from the table exists, but a few "quick fixes" left some routes lying. `travelbuddy/clients/website_sim.py` replays that session and prints what the frontend showed next to what the server actually stored.

Define **Content-Type** once: the header saying what format the body is in. The frontend only sends and accepts `application/json`.

#### PLANTED SETUP
Reference trips+stops API with five planted faults (each independent):
1. `POST /trips/{id}/stops` swallows a store write error and answers **200** `{"saved": true}`.
2. An oversized date string crashes the handler → plain-text `Internal Server Error` instead of JSON (should be **422**).
3. `POST /trips` answers **200** with no `Location`, so the frontend opens `/trips/undefined`.
4. A `text/plain` body on `POST /trips` is stored as a trip name (should be **415**).
5. A second create path, `POST /stops` with `trip_id` in the body, isn't in the route table.

#### TASKS
1. Reproduce the session with the simulator and match each symptom to its route.
2. Make every failure answer with an honest status code and a JSON body — no **2xx** for work that didn't happen.
3. Restore the `Location` the frontend needs after creating a trip, and refuse bodies that aren't JSON.
4. Remove the path that isn't in the route table.

#### GRADING
- Each fault probed separately (five test cases), plus the trips/stops contract regression.
- `POST /stops` → **404** or **405** (not a working create).
- Simulator run ends with stored state == what the frontend showed.

#### LEARNING OBJECTIVES
- Clients trust the status line; a **200** that didn't save is data loss.
- Off-contract routes are how invariants get bypassed.

---

### Lab api-04
**Difficulty:** L1  
**Title:** Give Every Error a Consistent Shape  
**Pack id:** `api-04-problem-details-everywhere`  
**Focus:** Problem Details — the Chapter 1 checkpoint

#### SITUATION
Every failure looks different: ad-hoc `{"error": ...}`, framework validation dumps, plain-text **404**. The frontend cannot parse one shape.

#### PLANTED SETUP
- Domain and framework errors in several shapes. `clients/error_sim.py` exercises them.

#### TASKS
1. One Problem Details format: `application/problem+json` with `type`, `title`, `status`, `detail`, `code`.
2. Convert application errors (stable codes such as `name_empty`, `trip_not_found`).
3. Convert framework validation / **404** / **405** to the same format.
4. Keep the HTTP status line aligned with `status` in the body.

#### GRADING
- Each error class → `problem+json` with expected `code`; success paths unchanged.

#### LEARNING OBJECTIVES
- Failures should be as predictable as successes. CORS moves to Auth (`api-03`) after login.

Full problem statement: [`SWE_HTTP_APIS_LAB_GUIDE.md`](./SWE_HTTP_APIS_LAB_GUIDE.md).

---

## Chapter 2 — Local Chaos While Developing

**Shelf blurb.** Same TravelBuddy REST API under development pressure: a seed importer while you scroll, flaky retries, a hammering client (rate limit), two tabs on one trip, and shipping typed fields without breaking old tabs.

Same `travelbuddy/` service and contract as Chapter 1. Every lab plants a client in `travelbuddy/clients/` that reproduces the traffic. Full problem statements: [`SWE_HTTP_APIS_LAB_GUIDE.md`](./SWE_HTTP_APIS_LAB_GUIDE.md).

### Lab api-06
**Difficulty:** L2  
**Title:** Fix the Trip Timeline  
**Focus:** Cursor pagination, filtering, limits on a stop list that keeps changing

#### SITUATION
The trip timeline view shows stops on `trip_timeline`, 20 at a time. While you scroll, a seed importer keeps adding stops: you see some twice and never see others. "Hide visited" shows visited stops anyway. And `?limit=100000` made the server answer with all of it and stall.

#### PLANTED SETUP
- `GET /trips/{id}/stops?page=&limit=` uses offset paging, sorted by `created_at` only.
- `?visited=false` parsed as a truthy string → filter does nothing. `date_before` ignored.
- No limit cap. `clients/timeline_view.py` scrolls while `clients/seed_importer.py` inserts.

#### TASKS
1. Page with an opaque cursor: `{ "items": [...], "next_cursor": ... }`, no `next_cursor` on the last page.
2. Keep a stable order so inserts during scrolling cause no duplicates and no skips.
3. Make `visited` and `date_before` filters work together with paging.
4. Default and cap `limit`; reject bad cursors, bad filters, and a cursor reused with different filters (Problem Details).

#### GRADING
- Walk all pages under concurrent inserts: union == expected set, no duplicates, no skips. Offset-only solutions fail.
- Filters correct across page boundaries; combined filters.
- `limit` above the cap → **422** (`limit_too_large`); garbage cursor → **400** (`cursor_invalid`); cursor from another filter → **400** (`cursor_filter_mismatch`).

#### LEARNING OBJECTIVES
- Offset pages drift under writes; a cursor is a sort position, not a row number.
- Query parameters are part of the contract and need validating like bodies.

---

### Lab api-07
**Difficulty:** L2  
**Title:** Stop Flaky Retries From Doubling Stops  
**Focus:** Safe vs idempotent methods; `Idempotency-Key` on create

#### SITUATION
On flaky Wi-Fi the frontend retries any request that's slow to answer. Three things went wrong in one afternoon: a stop was created twice; marking a stop visited came back unvisited; deleting a stop showed an error page even though the stop was gone.

Define **safe** (reading changes nothing: `GET`) and **idempotent** (doing it twice ends the same as once: `PUT`, `DELETE`, a `PATCH` that sets a value) once. `POST` is neither — that's why it needs help.

#### PLANTED SETUP
- `POST /trips/{id}/stops` always inserts.
- The frontend marks visited with `PATCH /stops/{id}` `{"toggle_visited": true}` — a retry flips it back.
- `DELETE /stops/{id}` crashes (**500**) when the stop is already gone.
- `clients/flaky_wifi.py` drops responses and retries; it also fires two identical creates at the same moment.

#### TASKS
1. Require an `Idempotency-Key` on stop create; a retry with the same key and body replays the first response without creating anything.
2. Same key with a different body is a conflict; a request whose twin is still running must not create a second stop.
3. Make marking visited idempotent — the frontend sends the value it wants, not "flip it".
4. Give a repeated `DELETE` a defined, non-crashing answer.

#### GRADING
- Retry storm → exactly one stop row; identical status + body on replay (incl. `Location`).
- Same key, different body → **409** (`idempotency_key_reused`). Missing key → **400** (`idempotency_key_required`).
- Two concurrent identical creates → one row; the other replays or gets **409** (`request_in_progress`).
- `PATCH` with `{"visited": true}` twice → visited; `toggle_visited` → **422**.
- Second `DELETE` → **404** (Problem Details), never 5xx.
- CORS preflight allows `Idempotency-Key` from the app origin.

#### LEARNING OBJECTIVES
- At-least-once clients need idempotent operations; design `PATCH` bodies to set state, not apply a delta.
- Stored-response replay beats "check if the place exists".

#### THREAD
Returns in `async-06`, `event-07`.

---

### Lab api-05 (pack planned)
**Difficulty:** L1  
**Title:** Slow Down the Hammering Client  
**Pack id:** `api-05-too-many-stops` (not shipped yet)  
**Focus:** Rate-limit stop create with **429** + `Retry-After`

See [`SWE_HTTP_APIS_LAB_GUIDE.md`](./SWE_HTTP_APIS_LAB_GUIDE.md) Chapter 2 for the full problem statement. Shelf shows a placeholder until the pack exists.

---

### Lab api-08
**Difficulty:** L2  
**Title:** Two Tabs Editing One Trip  
**Focus:** ETags for lost updates (`If-Match` → 412) and cheap polling (`If-None-Match` → 304)

#### SITUATION
Two tabs both opened "Goa week". One renamed it; the other changed the description a minute later from a stale tab — the rename vanished. Meanwhile, every open tab re-downloads the whole stop list every 5 seconds, even when nothing changed, and the server is mostly busy sending the same bytes.

Define **ETag** once: a version tag for one representation of a resource; the client sends it back to say "only if it's still this version".

#### PLANTED SETUP
- No ETags. `PATCH /trips/{id}` and `PATCH /stops/{id}` always overwrite.
- `clients/two_tabs.py` (stale writer) and `clients/poller.py` (5-second polling, counts bytes).

#### TASKS
1. Send an `ETag` on trip and stop reads and on successful writes.
2. Refuse writes that don't say which version they're based on, and writes based on an old version, without changing anything.
3. Answer a poll for an unchanged stop list with no body; any change to a stop on the trip must change the trip's tag.
4. Let the frontend's JavaScript read the tag.

#### GRADING
- Two-writer probe: exactly one write lands; the stale one gets **412** (`version_mismatch`), stored state unchanged.
- Missing `If-Match` on `PATCH`/`DELETE` → **428**.
- `If-None-Match` with current tag on `GET /trips/{id}/stops` → **304** empty body; after a stop edit → **200** with a new tag.
- `Access-Control-Expose-Headers` includes `ETag`; preflight allows `If-Match` / `If-None-Match`.

#### LEARNING OBJECTIVES
- Optimistic concurrency over HTTP; one ETag idea solves lost updates and polling cost.
- A collection's version depends on its members.

#### THREAD
Returns in Databases concurrency labs (row locks / version column).

---

### Lab api-09
**Difficulty:** L2–L3  
**Title:** Ship v2 Without Breaking Old Tabs  
**Focus:** Versioning + deprecation — the chapter checkpoint

#### SITUATION
Stops store `when` as free text (`"tomorrow morning"`), so the timeline can't sort or compare them. The new frontend wants `date_at` as an ISO-8601 timestamp. But old builds keep calling the unversioned routes and keep sending `"tomorrow morning"`.

Plan: `/v2/...` speaks `date_at`; `/v1/...` and the old unversioned routes keep speaking `when`, warn that they're going away, and read and write the **same** stops.

#### PLANTED SETUP
- Unversioned routes only, string `when` column.
- A planted phrase parser in `travelbuddy/when.py` (`"tomorrow morning"` → timestamp).
- `clients/old_tab.py` and `clients/new_site.py` work the same trip at the same time.

#### TASKS
1. Serve `/v2/...` with `date_at` (ISO-8601 with offset) and no free-text when field.
2. Keep `/v1/...` and the unversioned routes working with `when`, marked deprecated with a sunset date and a link to the migration note.
3. Store one value: a v1 write shows up correctly in v2 and the other way round; an unparseable v1 `when` is a field error.
4. Keep paging, idempotency, ETags, CORS, and Problem Details working on both versions; unknown versions are not found.

#### GRADING
- v1/unversioned responses carry `Deprecation`, `Sunset`, `Link`; v2 doesn't.
- Cross-version round trip in both directions on the same stop.
- `"next blue moon"` in v1 → **422** (`when_unparseable`). `/v3/trips` → **404** Problem Details.
- Chapter regression on `/v2`: cursor walk, idempotent create replay, stale `If-Match` → **412**, preflight from app origin. ETags are per representation (v1 and v2 tags may differ).

#### LEARNING OBJECTIVES
- Additive versioning and honest deprecation; old clients are a fact, not a bug.
- Values that look casual in the UI are typed fields in the API.

---

## Chapter 3 — Live Tabs Without Refresh

**Shelf blurb.** The other browser tab on the same trip should update when you change a stop — without hitting refresh. Then keep that stream honest when the connection drops.

Still one `travelbuddy/` process. **SSE** only (not WebSocket for the grade path).

### Lab api-13
**Difficulty:** L1  
**Title:** Update the Other Tab Without Refresh  
**Pack id:** `api-13-live-score-without-refresh`  
**Focus:** SSE push per trip

#### SITUATION
Two tabs on the same trip. You add a stop in one; the other stays stale until refresh. Polling `GET /trips/{id}/stops` every second is getting loud. Push changes over **SSE** instead.

#### PLANTED SETUP
- Stub stream route. `clients/trip_simulator.py` creates/updates stops.
- Polling may still exist; grade path uses the stream.

#### TASKS
1. Connect a stream scoped to one trip.
2. On stop create/update, subscribers get an event with stop id + snapshot fields.
3. Unknown trip → reject with a clear error.
4. Stream works without polling.

#### GRADING
- Subscriber receives events as the simulator writes.
- Wrong trip id fails cleanly.

---

### Lab api-14
**Difficulty:** L2  
**Title:** Resume the Stream After a Drop  
**Pack id:** `api-14-fans-on-the-metro`  
**Focus:** Heartbeats, reconnect, resume

#### SITUATION
The stream works until the tab drops. On reconnect it either shows nothing or replays the whole trip. Resume **forward only** from the last event id; send heartbeats so half-dead tabs notice.

#### PLANTED SETUP
- Stream from api-13. `clients/metro_tab.py` drops, then reconnects with `Last-Event-ID` / `?after=`.

#### TASKS
1. Periodic heartbeats.
2. Stable event ids.
3. Reconnect resumes forward only — no duplicates.
4. Too-old / unknown id → defined recovery (snapshot or ask for full refetch).

#### GRADING
- Kill connection, emit events, reconnect → those events once.
- Heartbeat within timeout. Full-list replay on reconnect fails.

---

## Chapter 4 — Who Is Asking

**Shelf blurb.** Give TravelBuddy users an identity and enforce ownership — login, credentialed CORS, ownership, CSRF, stream auth.

Packs: `api-16`…`api-19` planned; `api-03` (CORS after login) is on the shelf. Full problem statements live in [`SWE_HTTP_APIS_LAB_GUIDE.md`](./SWE_HTTP_APIS_LAB_GUIDE.md) Chapter 4.

| Lab | Title | Status |
| --- | --- | --- |
| api-16 | Log In to TravelBuddy | Pack planned |
| api-03 | Let the Browser Send Credentials | Pack rewritten (Auth wording); shelf placeholder until login ships |
| api-17 | Only Owners Change Their Trips | Pack planned |
| api-19 | Stop Cross-Site Requests From Riding the Session | Pack planned |
| api-18 | Sign In Across the Stream and Retries | Pack planned |

---

## Chapter 5 — Friend App Checklist

**Shelf blurb.** A friend is wiring a small mobile client to your API. Their checklist is the grade.

### Lab api-15
**Difficulty:** L2  
**Title:** Capstone: Pass the Friend App Checklist  
**Pack id:** `api-15-fantasyxi-api-review`  
**Focus:** Integration checklist across Ch1–3 (Auth when shipped)

#### SITUATION
A friend's mobile client checklist fails: wrong statuses, missing `Location`, offset paging, double creates on retry, free-text `when`, weak errors, silent stream. Fix the planted surface until `friend_app_checklist.py` exits 0.

#### PLANTED SETUP
Checklist covering Ch1–2 REST contracts + light SSE smoke. Regressions planted on `travelbuddy/`.

#### TASKS
1. Run the checklist; read failures.
2. Fix until exit 0.
3. Do not weaken the checklist.

#### GRADING
- Checklist exit 0. Spot checks: single row under retries; stale If-Match → **412**; one stream event.

---

## Explore (off shelf) — gRPC and GraphQL

Optional shapes on a **toy slice** beside REST — not a rewrite of TravelBuddy. Kept off the shelf until Auth + main REST path are solid.

### Lab api-10
**Difficulty:** L1  
**Title:** Try gRPC for Trip Notes  
**Pack id:** `api-10-grpc-playing-xi`  
**Focus:** Proto + unary RPC on a toy notes service

#### SITUATION
Trip **notes** are a chatty toy slice. Split them into `notes/` and call `GetNotes` over **gRPC** from `travelbuddy/`. REST trips/stops stay.

#### PLANTED SETUP
- `notes/` skeleton + proto path. `travelbuddy/` still scrapes notes JSON.

#### TASKS
1. Define `NotesService.GetNotes`.
2. Implement `notes/`; point `travelbuddy/` at it.
3. Prove a path uses the gRPC client.

#### GRADING
- RPC returns seeded notes; scrape path gone.

---

### Lab api-11
**Difficulty:** L2  
**Title:** Keep the Trip Notes Call Fast  
**Pack id:** `api-11-slow-service-hangs-scorecard`  
**Focus:** Deadlines and safe retries

#### SITUATION
Slow `notes/` hangs every trip screen that loads notes. Add a client deadline; retry only retryable codes — never `NOT_FOUND`.

#### TASKS
1. Short deadline on `GetNotes`.
2. Fail fast on the HTTP notes path.
3. Retry `UNAVAILABLE` / `DEADLINE_EXCEEDED` only, capped.

#### GRADING
- Slow upstream errors within budget; `NOT_FOUND` → one attempt.

---

### Lab api-12
**Difficulty:** L2  
**Title:** Query Trips with GraphQL  
**Pack id:** `api-12-evolve-the-proto-safely`  
**Focus:** Toy GraphQL nested query beside REST

#### SITUATION
Same data, different shape: `POST /graphql` answers `trip(id) { name stops { place date } }` in one request. Additive — REST stays.

#### PLANTED SETUP
- REST trips/stops work. `/graphql` stub returns empty `data`.

#### TASKS
1. Serve GraphQL at the planted path.
2. Nested trip + stops query.
3. Unknown trip → GraphQL error or null, not HTTP 500.
4. Keep REST working.

#### GRADING
- Nested query returns Goa week + stops; unknown id handled; REST still **200**.

---


## Pack / copy conventions (when implementing)

Mirror Git lab voice (see `.cursor/rules/git-lab-situations.mdc` and `.cursor/rules/http-lab-situations.mdc`), adapted for TravelBuddy:

- **SITUATION** then **YOUR TASK** — no command spoilers in tasks.
- No roommate/classmate cast — tell from **your** seat. Client is the **frontend**. Capstone may name a **friend app** / **mobile client** as the integrating party.
- Backtick paths, headers, trip/stop ids; bold sparingly for product emphasis.
- Overview/brief align with Situation in one or two sentences.
- Hints may name tools (`curl`, `grpcurl`, header names); tasks state outcomes.
- Prefer everyday words (trip, stop, frontend, browser) over phone / mobile-app / tenants / staging / deploy jargon.

### Suggested pack ids

Existing file ids are reused; only titles and content change. `api-02` was folded into honesty. `api-04` is Problem Details (Ch1). `api-05` (rate limit) is planned for Ch2. `api-f3` is stops + profile.

| Ch | Lab | Pack id slug (current file) | Target title |
| --- | --- | --- | --- |
| 1 | api-00 | `api-00-say-it-in-http` | Talk to a Server by Hand |
| 1 | api-f1 | `api-f1-is-anyone-listening` | Start the TravelBuddy Server |
| 1 | contract | `api-f1-design-the-contract` | Design the TravelBuddy API Contract |
| 1 | api-f2 | `api-f2-read-the-request` | Build the Trips API |
| 1 | api-f3 | `api-f3-check-ins-and-profile` | Add Stops and Profile |
| 1 | api-01 | `api-01-saved-but-the-ball-is-gone` | Find Why Saved Stops Disappear |
| 1 | api-04 | `api-04-problem-details-everywhere` | Give Every Error a Consistent Shape |
| 2 | api-06 | `api-06-paging-fixtures-that-keep-changing` | Fix the Trip Timeline |
| 2 | api-07 | `api-07-the-four-counted-twice` | Stop Flaky Retries From Doubling Stops |
| 2 | api-05 | `api-05-too-many-stops` (planned) | Slow Down the Hammering Client |
| 2 | api-08 | `api-08-two-organisers-one-fixture` | Two Tabs Editing One Trip |
| 2 | api-09 | `api-09-overs-is-not-a-number` | Ship v2 Without Breaking Old Tabs |
| 3 | api-13 | `api-13-live-score-without-refresh` | Update the Other Tab Without Refresh |
| 3 | api-14 | `api-14-fans-on-the-metro` | Resume the Stream After a Drop |
| 4 | api-16 | planned | Log In to TravelBuddy |
| 4 | api-03 | `api-03-let-the-fan-website-call-the-api` | Let the Browser Send Credentials |
| 4 | api-17 | planned | Only Owners Change Their Trips |
| 4 | api-19 | planned | Stop Cross-Site Requests From Riding the Session |
| 4 | api-18 | planned | Sign In Across the Stream and Retries |
| 5 | api-15 | `api-15-fantasyxi-api-review` | Capstone: Pass the Friend App Checklist |
| — | api-10…12 | Explore (off shelf) | gRPC / GraphQL toy slice |

`play.domainId`: `software-engineer`. `play.panelId`: `http-apis`.

---

## What "done" means for this subtrack

- [x] Dual-language contract + locked defaults (this doc)
- [x] TravelBuddy reskin of lab specs (Situation / Tasks / Grading) — Ch1–5 in LAB_GUIDE
- [x] Chapter map: HTTP→REST → chaos → SSE → Auth → friend-app checklist (Explore off shelf)
- [x] Pack titles + descriptions rewritten for shipped Ch1–3 + capstone + `api-03` Auth wording
- [x] Multi-fault starters + planted clients for shipped chaos / SSE labs (`travelbuddy/` in-memory store)
- [ ] `api-05` rate-limit pack + Auth packs (`api-16`…`api-19`) built
- [ ] Graders tightened beyond smoke/contract checks (esp. api-08 ETag, api-09 versioning, api-13…15 full probes)
- [ ] Optional blogs (HTTP status, idempotency, cursors, realtime)
