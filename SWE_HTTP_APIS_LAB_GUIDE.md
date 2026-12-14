# TravelBuddy — HTTP & APIs lab guide

Product story, problem statements, and learning intentions for Software Engineer → **HTTP & APIs**.

**Product.** TravelBuddy — a travel companion (trips, day stops, a light profile). You build the **backend**; the **frontend** (and later a friend / mobile client) calls it.

**Stack.** Python · FastAPI + uvicorn · in-memory store · `TRAVELBUDDY_PORT` (default `8080`) · CORS frontend `http://localhost:5173`.

**Arc.**

| Ch | Theme | What it is |
| --- | --- | --- |
| 1 | From HTTP to REST APIs | Raw HTTP → listen → trips → stops + profile (four labs) |
| 2 | Local Chaos While Developing | Offset pages → cursor timeline → retries → rate limit → two tabs → v2 fields |
| 3 | Live Tabs Without Refresh | SSE so the other tab updates |
| 4 | Who Is Asking | AuthN, sessions, cookies, tokens, CORS, AuthZ, and CSRF |
| 5 | Friend App Checklist | Capstone integration checklist |

Pack file ids stay historical (e.g. `api-f1-is-anyone-listening`); only titles and copy change.

---

## Chapter 1 — From HTTP to REST APIs

**Chapter intention.** Get TravelBuddy listening, then build its REST surface in two steps (trips, then stops + profile). Chapter 1 ends there — four shelf labs.

**What learners should leave with.** What a backend process is; how REST methods, status codes, and headers form an API contract; and a working trips / stops / profile surface to harden under Chapter 2 pressure.

### Talk to a Server by Hand

- **Pack id:** `api-00-say-it-in-http`
- **Difficulty:** L0
- **Brief:** Send raw HTTP requests with `curl` to a server already running on port 8000 in your lab and read the method, headers, body, and status for yourself.

#### Problem statement

**SITUATION:**

**HTTP (Hypertext Transfer Protocol)** is the standard protocol that clients and servers use to exchange requests and responses on the web. An **HTTP server** is a program that listens for those requests and sends back responses containing data, status codes, and headers.

An HTTP server is already running on **port 8000** in your lab. Use `curl` to talk to it, retrieve its responses, and investigate how it handles different requests. Treat it as a black box; you do not need to open or change its code.

**YOUR TASK:**

Collect what you find below and fill the **Investigation** form. Then **Submit**.

1. Send a `GET` request to `/` on port **8000** using `curl -v` and retrieve the response. Record the request line, the headers sent by your client, the response status line, and the response body.
2. Send a `POST` request to `/` with a JSON body but no `Content-Type` header. Send it again with `Content-Type: application/json`. Compare the responses and note what changed.
3. Send `GET` requests to `/hello` and `/HELLO`. Compare the responses and explain whether the URL paths are treated as the same resource.
4. Send a `PUT` request to `/` with any body. Record the response status code and identify the response header that lists the methods the server accepts.
5. From your investigation, explain what the request line, a request header, the response status line, and `Content-Type` tell you.

#### Learning intention

HTTP is a text protocol with a fixed shape: a method and path, headers, an optional body, then a status line and headers in the response. Every later lab asks a question about one of those parts, so being able to read them directly makes debugging much faster.

This lab is HTTP only. There is no REST yet: no resources, no route design, no status-code conventions for an API. Those start in *Build the Trips API*.

*Overview (shelf):* Send raw HTTP requests with curl to a server already running on port 8000 in your lab and read the method, headers, body, and status for yourself.

---

### Start the TravelBuddy Server

- **Pack id:** `api-f1-is-anyone-listening`
- **Difficulty:** L0
- **Brief:** Start the TravelBuddy backend on `TRAVELBUDDY_PORT` and answer `GET /health` with **200** `{"ok": true}`.

#### Problem statement

**SITUATION:**

You're building **TravelBuddy** — a travel companion you want for yourself. Plan a trip, add a place for each day, keep a light profile. The UI will live in a frontend; this track is where you build the **backend** that answers it.

This is the first step. There is no earlier lab to continue from: you start here with a blank process that should become your server.

A starter sits in `travelbuddy/main.py`. Run it today and it prints `not listening yet`, then quits. A program that has quit cannot answer a frontend — or you.

To be reachable, a server has to **listen on a port**: a door number on the machine where requests arrive. TravelBuddy reads `TRAVELBUDDY_PORT` (default `8080`) and, for now, only needs to listen on `127.0.0.1` (this machine).

Before trip routes or profiles, give yourself a **health check**: one URL that only means "I'm up." You (and later the frontend) will call `GET /health` before anything else. No trip routes yet.

> [!note] Python reference
> The starter is **FastAPI** + **Uvicorn**. For a short refresher on that pairing, see *Core HTTP end to end* (Uvicorn / FastAPI section) in References.

**YOUR TASK:**

1. Make the server keep running and listen on `127.0.0.1` at the port in `TRAVELBUDDY_PORT` (default `8080`).
2. Answer `GET /health` with status **200** and JSON `{"ok": true}`. `ok` must be the boolean `true`, not the text `"true"`.

#### Learning intention

A server is a long-lived process bound to a host and port. Until it listens and answers `/health`, nothing else matters.

*Overview (shelf):* Start TravelBuddy's backend from scratch: keep `travelbuddy/main.py` listening on `127.0.0.1` and make `GET /health` return **200** with `{"ok": true}`.

---

### Design the TravelBuddy API Contract

- **Pack id:** `api-f1-design-the-contract`
- **Difficulty:** L1
- **Brief:** Design the complete TravelBuddy API contract before implementing its trips, stops, and profile routes.

#### Problem statement

**SITUATION:**

The TravelBuddy server is running, but the frontend and backend team need to agree on how they will communicate before implementation begins.

An **API contract** describes that agreement: the endpoints a client can call, the HTTP methods they use, the data sent and returned, and the status codes the client can expect. It gives both sides a shared definition of the API without tying that definition to a particular implementation.

The frontend needs to manage trips, add day stops to those trips, and show a small user profile. The next two labs will implement this API in stages: first trips, then stops and profile. Design the contract for the whole surface now so both implementation labs can follow the same agreement.

**YOUR TASK:**

1. Create `travelbuddy/openapi.yaml` using **OpenAPI 3.1**. Describe every operation in the endpoint list below. Use these paths and HTTP methods; do not add alternate routes for the same actions.

   | Resource | Method | Path | Purpose |
   | --- | --- | --- | --- |
   | Trips | `GET` | `/trips` | List trips |
   | Trips | `POST` | `/trips` | Create a trip |
   | Trip | `GET` | `/trips/{trip_id}` | Retrieve one trip |
   | Trip | `PATCH` | `/trips/{trip_id}` | Rename a trip |
   | Trip | `DELETE` | `/trips/{trip_id}` | Delete a trip |
   | Stops | `GET` | `/trips/{trip_id}/stops` | List stops for a trip |
   | Stops | `POST` | `/trips/{trip_id}/stops` | Add a stop to a trip |
   | Stop | `DELETE` | `/stops/{stop_id}` | Delete a stop |
   | Profile | `GET` | `/profile` | Retrieve the profile |
   | Profile | `PATCH` | `/profile` | Update the profile's display name |

2. For each operation, document its purpose, path parameters, query parameters if needed, request body if applicable, successful response, and possible error responses. Define the JSON fields and their types, and mark required and optional request fields.
3. Model the data needed by TravelBuddy: a trip has a name; a stop belongs to a trip and represents a place on a particular date; and the profile has a display name. Choose the remaining fields and JSON shapes, and keep them consistent wherever the same resource appears.
4. Define the status codes the client can expect. Cover successful reads, creates, updates, and deletes, plus **400**, **404**, **405**, **409**, and **422** where appropriate. Explain what each documented error means to the client.
5. Document success and error responses for each operation (status codes and JSON body shapes).
6. Include representative request and response examples. Make sure the list and individual-resource responses use compatible schemas, and that every path parameter is declared and used consistently.

The endpoint list and resource requirements are fixed because the next two labs implement them. The detailed JSON representation, optional fields, and response structure are yours to design. Your contract should be clear enough that another developer could implement it without asking you what each endpoint means.

#### Learning intention

An API contract makes the client-server agreement explicit before implementation. OpenAPI gives that agreement a machine-readable structure, while the design decisions around schemas, status codes, and headers teach you to think from the client's perspective.

*Overview (shelf):* Design the complete TravelBuddy API in OpenAPI before implementation: five trip operations, three stop operations, and two profile operations.

---

### Build the Trips API

- **Pack id:** `api-f2-read-the-request`
- **Difficulty:** L1
- **Brief:** Implement the trips routes with honest status codes.

#### Problem statement

**SITUATION:**

Your TravelBuddy server is listening and `/health` works. Next you want the app to manage **trips** — list them, create one, open one, rename it, delete it. That is the first real surface of the product you are building for yourself.

This lab's starter plants the **trips contract** (five trip operations only). Open the **API Spec** tab on the left: that is what you implement against. You do not redesign the surface here. Stops and profile come later when you grow the same API.

TravelBuddy's backend is a **REST API**. Your future frontend (and you, with curl) will talk to it with `GET`, `POST`, `PATCH`, and `DELETE` — each doing a different kind of operation.

`main.py` starts the app, `db.py` holds the in-memory trips, and `trips.py` is where you wire the routes. Use the **API Spec** tab for each path, HTTP method, request and response JSON, status codes, and headers.

**YOUR TASK:**

1. Implement these five operations exactly as described in the **API Spec** tab:
   - `GET /trips` — list trips.
   - `POST /trips` — create a trip.
   - `GET /trips/{trip_id}` — retrieve one trip.
   - `PATCH /trips/{trip_id}` — rename a trip.
   - `DELETE /trips/{trip_id}` — delete a trip.
2. Match the Spec's shapes and status codes. Do not change the contract to fit your implementation.

#### Learning intention

REST shape in the small: resources at URLs, HTTP methods as verbs, status codes as the UI’s signal.

*Overview (shelf):* Grow your TravelBuddy backend: implement the trips REST API from the Spec.

---

### Add Stops and Profile

- **Pack id:** `api-f3-check-ins-and-profile`
- **Difficulty:** L1
- **Brief:** Implement stops and profile routes with honest status codes.

#### Problem statement

**SITUATION:**

Trips alone are not enough for the TravelBuddy you are building. You also want **stops** — one place per trip per date — and a small **profile** with a display name at the top. Same project, next slice of the API.

TravelBuddy's backend is still a **REST API** — `GET`, `POST`, `PATCH`, and `DELETE` for different operations. Open the **API Spec** tab on the left: that is the stops and profile contract for this lab.

Trip routes are already planted in this lab's starter (`trips.py`) — a fixed setup for this workspace, not a live copy of whatever you last edited in Build the Trips API. Leave `trips.py` alone. Wire `stops.py` and `profile.py` instead. `main.py` starts the app; `db.py` holds the in-memory data. Use the **API Spec** tab for each path, HTTP method, request and response JSON, and status codes.

> [!note] The storage is already done for you
> `db.py` keeps trips, stops, and the profile in local Python dictionaries. Alongside the trip helpers, it now has `list_stops`, `create_stop`, `delete_stop`, `get_profile`, and `update_profile`.
>
> Call these from `stops.py` and `profile.py` instead of touching the dictionaries yourself. Each helper raises a clear error (for example `duplicate_date` or `trip_not_found`) that you turn into the right status code.

**YOUR TASK:**

1. Implement these three stop operations exactly as described in the **API Spec** tab:
   - `GET /trips/{trip_id}/stops` — list the stops belonging to a trip.
   - `POST /trips/{trip_id}/stops` — add a stop to a trip.
   - `DELETE /stops/{stop_id}` — delete a stop.
2. Implement these two profile operations exactly as described in the same Spec:
   - `GET /profile` — retrieve the profile.
   - `PATCH /profile` — update the display name.
3. Match the Spec's request and response shapes and status codes. Do not change the contract to fit your implementation.
4. Leave the planted trip routes working. Do not change their behaviour to make the new routes pass.

#### Learning intention

Grow the same API with nested resources (stops under a trip) and a simple profile — without re-teaching REST.

*Overview (shelf):* Grow your TravelBuddy API with stops and a simple profile; trip routes stay planted. Chapter 1 ends here.

---

## Chapter 2 — Local Chaos While Developing

**Chapter intention.** Chapter 1 left you with trips, stops, and a profile. Chapter 2 adds harder backend behaviours — first basic city place-catalog paging, then stable cursors under change, safe retries, rate limits, concurrent edits, and field versioning — as **implement-with-rules** labs. Prefer building from a stub over hunting UI bugs you cannot open.

**What learners should leave with.** Offset paging; cursor paging while the catalog changes; idempotent writes under retries; rate limits with `Retry-After`; ETags for lost updates and cheap polls; path versioning with honest deprecation.

### Page the Place Catalog

- **Pack id:** `api-02-page-the-stop-list`
- **Difficulty:** L1
- **Brief:** Build `GET /cities/{id}/places` with `page` and `limit` so the frontend can browse the catalog in chunks.

#### Problem statement

**SITUATION:**

You're building **TravelBuddy**. Travellers browse a city's **places** catalog and add ones they like to a trip. Goa already has dozens of places — the frontend cannot load them all in one request. You need `GET /cities/{city_id}/places` to return the catalog in **pages**, newest first, so the client can ask for the next chunk with **Next**.

**Offset paging** uses a page number and a page size: `?page=1&limit=20` means "skip 0, take 20," `?page=2&limit=20` means "skip 20, take 20." The starter returns the whole catalog with no paging. The **API Spec** tab has the contract — implement it in `travelbuddy/places.py` (same Chapter 1 layout: `main.py`, `trips.py`, `stops.py`, `places.py`, `profile.py`, `db.py`).

**YOUR TASK:**

1. Implement `GET /cities/{city_id}/places` with `page` and `limit`: `{ "items": [...], "page": ..., "limit": ... }`.
2. Keep newest-first order from `db.list_places`. Default `page` 1 and `limit` 20; cap `limit` at 100 (**422** `limit_too_large` above the cap).
3. Reject a bad `page` or `limit` with a JSON error and a stable `code`.

#### Learning intention

Page + limit is the first cut of list paging: skip *N* rows, take a window, echo the page size.

*Overview (shelf):* Implement offset paging on GET /cities/{id}/places with page, limit, and a limit cap.

### Keep Place Paging Stable When Places Change

- **Pack id:** `api-06-paging-fixtures-that-keep-changing`
- **Difficulty:** L2
- **Brief:** Offset paging drifts when the catalog changes — switch `GET /cities/{id}/places` to cursors and a limit cap.

#### Problem statement

**SITUATION:**

You're building **TravelBuddy**. In **Page the Place Catalog** you already shipped the first cut of place paging — `GET /cities/{city_id}/places` with `?page=` and `?limit=`, newest first, so the frontend can walk the catalog with **Next**.

That works while the catalog stays quiet. As soon as other requests create or delete places mid-walk, the same page number points at different rows:

- **Create above the window.** The client already saw places 1–20. A new place lands at the top (newest first). Everything slides down one place. Page 2's "skip 20" now starts on what used to be place 20 — so that place appears **twice**.
- **Delete above the window.** The client already saw places 1–20. Someone deletes an early place. Everything slides up one place. Page 2's "skip 20" jumps past a place that never appeared on page 1 or page 2 — so that place is **never shown**.

A **cursor** is a bookmark instead: "continue after *this* place," not "skip *N* rows." On the wire it is one string — `{created_at}|{id}` of the last place you returned (for example `2026-03-01T10:45:00+00:00|place_goa_45`). The client echoes it as `?cursor=…`; the server splits on the first `|` to resume. The starter still has your offset handlers. Replace them with cursor paging in `travelbuddy/places.py`. The **API Spec** tab has the contract.

**YOUR TASK:**

1. Change `GET /cities/{city_id}/places` from `?page=` offset paging to cursor paging. Follow the **API Spec** tab for query params and the success body (`items`, and `next_cursor` when another page exists — omit `next_cursor` on the last page).
2. Encode `next_cursor` as `{created_at}|{id}` of the last place on the page; when `cursor` is present, split on the first `|` and continue after that sort position (newest first).
3. Keep a stable newest-first order. A client that walks every page while other creates and deletes happen must see each remaining place **once** — no repeats, no gaps.
4. Default and cap `limit`. Reject a bad cursor with a JSON error and a stable `code` (`cursor_invalid`).

#### Learning intention

Page numbers drift when the list changes mid-walk. A cursor is a sort position, not a row number.

*Overview (shelf):* Continue place-catalog paging — replace offset pages with cursors so creates and deletes mid-walk never duplicate or skip places.

### Make Stop Writes Safe to Retry

- **Pack id:** `api-07-the-four-counted-twice`
- **Difficulty:** L2
- **Brief:** Cursor paging is done — add Idempotency-Key, set-state visited, and a defined second DELETE.

#### Problem statement

**SITUATION:**

You're building **TravelBuddy**. In **Keep Place Paging Stable When Places Change** you fixed place-catalog walks with cursors. Next: stop **writes** must stay correct when the frontend retries after a slow or missing reply — even when the first request already ran.

HTTP methods differ under a retry:

- **GET is safe.** Reading twice changes nothing.
- **DELETE and set-state PATCH are idempotent.** Twice ends like once (still gone / still visited).
- **POST create is neither.** Each call inserts another stop. A retry without an `Idempotency-Key` doubles a stop on the timeline.

In `stops.py` today: create always inserts, mark-visited still accepts a toggle (a retry flips visited back), and a second delete of a missing stop crashes. Trips, profile, and place paging already work. The **API Spec** tab has the contract for this lab.

**YOUR TASK:**

1. On `POST /trips/{trip_id}/stops`, require an `Idempotency-Key` header. On the first success, remember that response. When the client retries with the **same key and the same body**, replay the first **201** (same JSON and `Location`) and do **not** insert another stop. If the header is missing, answer **400** with `code` `idempotency_key_required`.
2. On `PATCH /stops/{stop_id}`, set visited to the value the client sends — accept `{"visited": true}` or `{"visited": false}`. Reject `toggle_visited` with **422**. A retry that sets `visited` to `true` again must leave the stop visited.
3. On `DELETE /stops/{stop_id}`, the first call removes the stop (**204**). A second delete when it is already gone must answer **404** with a JSON error — never **5xx**.

#### Learning intention

At-least-once clients need idempotent operations. Idempotency-Key on create; set-state PATCH (not toggle); defined second DELETE.

*Overview (shelf):* After cursor paging, make stop create / visited / delete safe under client retries.


### Slow Down the Hammering Client

- **Pack id:** `api-05-too-many-stops`
- **Difficulty:** L1
- **Brief:** Idempotency is done — cap POST creates per window; 429 + Retry-After when spent; GET stays free.

#### Problem statement

**SITUATION:**

You're building **TravelBuddy**. In **Make Stop Writes Safe to Retry** you made stop create safe under retries with an `Idempotency-Key`. That only protects the *same* request sent twice. A client can still fire **many different** creates in a short burst — each with a new key — and fill the timeline with junk.

**Rate limiting** caps how many writes you accept in a time window. When the budget is spent, answer **429** and tell the client how long to wait with a `Retry-After` header (seconds). A rejected create must not insert a stop. Do not rate-limit reads (`GET`) — paging and refresh must still work while creates are throttled.

In `stops.py` today: create is already idempotent, but there is no create budget. Helpers live in `db.rate_check`. The **API Spec** tab has the contract for this lab.

**YOUR TASK:**

1. On `POST /trips/{trip_id}/stops`, after idempotent replay, enforce a create budget of **10** creates per **60** seconds (`db.rate_check`).
2. When the budget is spent, answer **429** with JSON `code` `rate_limited` and a `Retry-After` header in seconds — and create **nothing**.
3. Do not rate-limit `GET /trips/{trip_id}/stops`.

#### Learning intention

**429** is a status the client can act on; `Retry-After` tells it how long to wait.

*Overview (shelf):* After idempotent creates, rate-limit new stop creates with 429 and Retry-After.

### Add ETags for Concurrent Edits

- **Pack id:** `api-08-two-organisers-one-fixture`
- **Difficulty:** L2
- **Brief:** Rate limiting is done — ETag on trips; stale If-Match → 412; unchanged stop poll → 304.

#### Problem statement

**SITUATION:**

You're building **TravelBuddy**. In **Slow Down the Hammering Client** you capped how fast new stops can be created. Next: more than one tab may edit the **same** trip at once. Without a version tag, a stale save can overwrite a newer rename, and polls re-download the whole stop list even when nothing changed.

An **ETag** is a version tag for one representation of a resource. The client sends it back to say "only if it is still this version" (`If-Match` on writes) or "only if it changed" (`If-None-Match` on polls). Rows already carry a `version` counter in `db.py` — format the header with `db.etag(version)`. Stop-list changes bump the parent trip's version so the collection tag moves when any stop changes.

In `trips.py` / `stops.py` today: reads and writes ignore ETags. Idempotent create and rate limits already work. The **API Spec** tab has the contract for this lab.

**YOUR TASK:**

1. On `GET /trips/{trip_id}`, send an `ETag` header for the current trip version (`db.etag(row["version"])`).
2. On `PATCH /trips/{trip_id}`, require `If-Match`. Missing → **428**. Stale tag → **412** `version_mismatch` and no write. On success, return the new `ETag`.
3. On `GET /trips/{trip_id}/stops`, honour `If-None-Match` against the trip's version: same tag → **304** empty body; otherwise **200** with an `ETag`.

#### Learning intention

One ETag idea fixes lost updates (`If-Match` → **412**) and cheap polls (`If-None-Match` → **304**). A collection's version depends on its members.

*Overview (shelf):* After rate limits, add ETags so stale trip saves fail out loud and unchanged stop-list polls return 304.


---

### Ship v2 Without Breaking Old Tabs

- **Pack id:** `api-09-overs-is-not-a-number`
- **Difficulty:** L2
- **Brief:** Path-version the API; v1 deprecated with `when`; v2 with `date_at`; same store; chapter behaviours intact.

#### Problem statement

**SITUATION:**

You're building **TravelBuddy**. Stops still store `when` as free text (`"tomorrow morning"`), which is hard to sort. The next client build wants `date_at` as an ISO-8601 timestamp. Older tabs and clients still call the unversioned routes and still send free-text `when`.

Example: an old tab creates a stop with `"when": "tomorrow 5pm"`. A new tab on `/v2` should see that same stop as a typed `date_at` — one stored value, two shapes. Shipping `/v2` must not break the old tab: keep `/v1` and the unversioned routes on `when`, mark them deprecated, and share the same store.

Plan: `/v2/...` speaks `date_at`; `/v1/...` and the old unversioned routes keep speaking `when`, warn that they are going away, and read and write the **same** stops. A planted phrase parser in `travelbuddy/when.py` maps familiar phrases to timestamps. The **API Spec** tab shows the `/v1` and `/v2` surface. Cursor paging, idempotent create, and ETags already work on the unversioned routes — keep them working under both versions.

**YOUR TASK:**

1. Serve `/v2/...` with `date_at` (ISO-8601 with offset) and no free-text `when` field.
2. Keep `/v1/...` and the unversioned routes working with `when`, marked deprecated with a sunset date and a link to the migration note.
3. Store one value: a v1 write shows up correctly in v2 and the other way round; an unparseable v1 `when` is a field error.
4. Keep cursor paging, idempotent create, and ETags working on both versions. Unknown versions are not found.

#### Learning intention

Path versioning with honest deprecation: typed `date_at` on `/v2`, free-text `when` on `/v1`, one store. Old clients are a fact. Chapter 2 checkpoint.

*Overview (shelf):* Ship `/v2` with typed `date_at` while `/v1` keeps free-text `when` on the same store — without breaking paging, retries, and ETags.


---

## Chapter 3 — Live Tabs Without Refresh

**Chapter intention.** Chapter 2 still polls for stop-list freshness. Push stop changes to the other tab over SSE instead, then keep that stream honest when the connection drops.

**What learners should leave with.** Push vs poll for live UI state; stream scoping; event ids, heartbeats, and forward-only resume.

### Update the Other Tab Without Refresh

- **Pack id:** `api-13-live-score-without-refresh`
- **Difficulty:** L1
- **Brief:** SSE stream per trip; subscribers get events when stops change.

#### Problem statement

**SITUATION:**

You're building **TravelBuddy**. Chapter 2 hardened the stop list under chaos — paging, retries, rate limits, ETags, and versioning. The other browser tab still only learns about new stops by polling `GET /trips/{id}/stops` every second, and that hammering is getting loud.

Example: Tab A adds **Calangute** on Goa week. Tab B still shows the old list until refresh. You want Tab B to update as soon as the create lands — without another poll round-trip.

**SSE** (Server-Sent Events) is a one-way stream from the backend to the browser: the tab keeps a connection open and the server pushes events when something changes. The Chapter 1 tree is already in place (`main` / `trips` / `stops` / `profile` / `db`); `stream.py` accepts subscribers. Stop create/update do not publish yet. The **API Spec** tab has the stream contract.

**YOUR TASK:**

1. Let a tab connect to a live stream scoped to one trip (`GET /trips/{trip_id}/stream`).
2. When a stop is created or updated, subscribers on that trip receive an event with the stop id and useful snapshot fields.
3. Reject a stream for an unknown trip with a clear error.
4. The stream must work without polling.

#### Learning intention

SSE is a one-way push channel. Scope the stream per trip; emit on stop changes; reject unknown trips cleanly.

*Overview (shelf):* Stop polling the trip every second — push stop changes to the other tab over SSE.

---

### Resume the Stream After a Drop

- **Pack id:** `api-14-fans-on-the-metro`
- **Difficulty:** L2
- **Brief:** Heartbeats + forward-only resume from last event id; no full-list duplicate replay.

#### Problem statement

**SITUATION:**

You're building **TravelBuddy**. The other-tab SSE stream from the last lab works on a stable connection. On a flaky network the tab drops mid-trip, misses a few stop updates, then reconnects. Today a reconnect either shows nothing new or would need a full list refetch that flickers duplicates.

Example: Tab B was watching Goa week, saw event id `7` (Calangute), then the laptop slept. While it was gone, Tab A added **Anjuna** and **Vagator**. On wake Tab B should ask for everything **after** id `7` — those two stops once — not a replay of Calangute and not an empty stream.

Each SSE event should carry a stable **id**. On reconnect the tab sends the last id it saw (`Last-Event-ID` or `?after=`). The backend resumes **forward only**. Periodic **heartbeats** keep the connection honest so a half-dead tab notices. Paging, retries, and ETags from earlier labs stay in place. The **API Spec** tab has the resume / heartbeat contract.

**YOUR TASK:**

1. Send periodic heartbeats on the stream.
2. Give every event a stable id.
3. Reconnect with the last id resumes forward only — no duplicates of already-seen events.
4. If the id is too old or unknown, either replay from a safe snapshot or continue live with an empty catch-up — pick one behaviour and stick to it.

#### Learning intention

Resume tokens / Last-Event-ID; heartbeats detect half-dead connections; never replay the whole trip on every reconnect.

*Overview (shelf):* Connections drop — heartbeats, reconnect, and resume from Last-Event-ID without replaying the whole trip.

---

## Chapter 4 — Who Is Asking

**Chapter intention.** Give TravelBuddy users an identity and enforce ownership. Learners first establish identity, understand how credentials travel between a browser and an API, configure credentialed cross-origin requests, and then protect every resource and side channel with authorization and CSRF controls.

**What learners should leave with.** Authentication (who you are) versus authorization (what you may do); the difference between cookie-based sessions and bearer tokens; what CORS does and does not protect; when to answer 401, 403, or 404; and why ownership checks belong on every route and side channel, including lists, cursors, ETags, streams, and idempotency replays.

---

### Log In to TravelBuddy

- **Pack id:** `api-16-who-goes-there`
- **Difficulty:** L1
- **Brief:** Add login and logout; protect trip, stop, and profile routes with 401 and a `WWW-Authenticate` header.

#### Problem statement

**SITUATION:**

Right now anyone who can reach port 8080 can list, rename, and delete any trip. Before the frontend can show "your trips", TravelBuddy needs to know who is asking.

For the browser client, use a server-managed session identified by a cookie. The browser stores and sends that cookie automatically when the request's cookie and cross-origin rules allow it. A bearer token is a different approach: the client explicitly sends it in an `Authorization: Bearer ...` header. Choose and document the browser credential mechanism in `travelbuddy/README.md`; this track uses the session-cookie approach so learners can later reason about credentialed CORS and CSRF. Keep the health check public so the frontend can confirm the server is up before anyone logs in.

**YOUR TASK:**

1. Seed two demo users (for example `ana` and `ben`). Store passwords only as salted hashes, never in plain text.
2. `POST /login` with valid credentials creates a session and returns **200** with the user's id and display name. Wrong credentials return **401** as Problem Details with `code` `invalid_credentials`, and the message does not reveal which field was wrong.
3. Every trip, stop, and profile route requires a session. A missing or expired session returns **401** with a `WWW-Authenticate` header and `code` `auth_required`.
4. `POST /logout` ends the session. The same request afterwards returns **401**.
5. `GET /health` stays public. Keep all login and logout failures in the Problem Details format established in Chapter 1.

#### Learning intention

Authentication answers "who is this?". A **401** means "prove who you are" and is not the same as **403**, which means "I know who you are, and the answer is no". Passwords are never stored in plain text, failed logins never reveal which field was wrong, and public routes are a deliberate list, not an accident.

*Overview (shelf):* Add login and logout to TravelBuddy; every trip, stop, and profile route now requires a signed-in user.

---

### Let the Browser Send Credentials

- **Pack id:** `api-03-let-the-fan-website-call-the-api`
- **Difficulty:** L2
- **Brief:** Configure credentialed CORS for `http://localhost:5173`; allow the intended browser origin and reject other origins.

#### Problem statement

**SITUATION:**

TravelBuddy now has login and logout. The frontend runs at `http://localhost:5173`, while the API runs at `http://localhost:8080`. They are different origins because the ports differ. When the frontend tries to load a signed-in user's trips, the browser blocks the response. The API works when called directly with `curl`, but that does not prove a browser is allowed to read its response.

The frontend uses the session cookie established by login. For a cross-origin request, the browser must be told that credentials are allowed, and the frontend must explicitly include credentials. A wildcard origin (`Access-Control-Allow-Origin: *`) cannot be used for credentialed requests. CORS is a browser-enforced access rule; it does not authenticate a user or decide whether that user owns a trip.

Browsers send preflight and credentialed requests from `http://localhost:5173`; a different origin must remain blocked.

**YOUR TASK:**

1. Allow the frontend origin `http://localhost:5173` to call the API with credentials. Do not use a wildcard origin.
2. Handle the browser's preflight request and allow only the methods and headers the frontend actually uses.
3. Configure the frontend request to include credentials so the session cookie is sent, and configure the API response to allow credentials.
4. Ensure a different origin is not granted access. Do not treat CORS as a substitute for login or authorization checks.
5. **Submit** probes the allowed origin, preflight, credentialed request, and a rejected origin.

#### Learning intention

CORS controls which browser origins may read cross-origin responses. Cookies carry the session credential; CORS does not establish identity. Credentialed CORS requires an explicit allowed origin, while bearer tokens are normally sent explicitly in an `Authorization` header and still require normal authentication and authorization checks.

*Overview (shelf):* Make the signed-in browser frontend call the API across ports using its session cookie, while keeping other origins blocked.
---


### Only Owners Change Their Trips

- **Pack id:** `api-17-not-your-trip`
- **Difficulty:** L2
- **Brief:** Give each trip an owner; enforce ownership on every route, list, cursor, ETag, stream, and idempotency replay.

#### Problem statement

**SITUATION:**

Logged in as `ana`, you can still rename `ben`'s trip. Authentication alone does not stop that. Authorization has to be checked on each request, and it also has to hold for the places a user can reach a trip indirectly: a list that includes other users' trips, a cursor that leaks them, an ETag that confirms a trip exists, a stream that pushes its stops, or a retry that replays another user's response.

Seeded ownership: `trip_goa` belongs to `ana`, and `trip_himalaya` belongs to `ben`.

**YOUR TASK:**

1. Record an owner on every trip. Creating a trip sets the owner from the session. A client-supplied owner field is rejected with **422** and a field error.
2. A logged-in user who is not the owner gets **404** `trip_not_found` on read, rename, delete, stop routes, and the trip's stream. Use **404** rather than **403** so the trip's existence is not revealed. Document this choice and the reason in `travelbuddy/README.md`.
3. Trip lists return only the caller's trips. Other users' trips must not leak through paging cursors, ETags (a **304** for someone else's trip confirms it exists), or the SSE stream.
4. Idempotency keys are scoped to the user as well as the key. The same key from two different users must not replay the other user's response.
5. A stale write (**412**) or a retry from a non-owner behaves the same as the **404** case.

#### Learning intention

Authorization answers "may this user do this?". Enforce it on every route and on every side channel. A cache, replay, cursor, or stream that ignores ownership is an authorization bug even when the main route check passes. The choice between **403** and **404** is a privacy decision, so the lab asks learners to make it on purpose and explain it.

*Overview (shelf):* Make each trip owner-only, including lists, cursors, ETags, streams, and retry replays.

---

### Stop Cross-Site Requests From Riding the Session

- **Pack id:** `api-19-a-page-you-did-not-open`
- **Difficulty:** L2
- **Brief:** Set `SameSite`, `HttpOnly`, and `Secure` on the session cookie; require a CSRF token on state-changing requests from the browser.

#### Problem statement

**SITUATION:**

Logged in as `ana`, you open a page on a different site. It contains a hidden form that posts to `POST /logout` on TravelBuddy, and then to a route that renames your trip. Your browser attaches your session cookie to every request to `localhost:8080` automatically, so the server sees a valid signed-in user. This is Cross-Site Request Forgery (CSRF).

The previous lab allowed the frontend to make credentialed cross-origin requests, and the login lab added session cookies. Those two facts together make this possible.

A hostile page can forge the same cookie-authenticated request a real user would send.

**YOUR TASK:**

1. Set the session cookie to `HttpOnly`, `Secure` (on localhost, use the local-dev exception and document it), and `SameSite=Lax` or stricter.
2. Issue a CSRF token at login and return it in the login response body. The browser sends it back in an `X-CSRF-Token` header on every state-changing request (`POST`, `PATCH`, `DELETE`).
3. A state-changing request with a missing or wrong CSRF token returns **403** as Problem Details with `code` `csrf_failed`. The request changes nothing.
4. Safe methods (`GET`) do not require the token.
5. **Submit** checks that forged cross-site requests are rejected while normal credentialed requests from the app origin still work.

#### Learning intention

Cookies are sent automatically, so the server cannot assume that a request carrying a valid cookie came from the user. A CSRF token is a value the attacker's page cannot read, which lets the server tell a real user action from a forged one. `SameSite` cuts down the attack surface, and the token closes the gap that remains.

*Overview (shelf):* A hostile page can ride your session cookie to rename your trip — add SameSite, HttpOnly, and a CSRF token to every state change.

---

### Sign In Across the Stream and Retries

- **Pack id:** `api-18-the-stream-knows-who`
- **Difficulty:** L2
- **Brief:** Authenticate the SSE stream and scope retries and polls per user; a session that ends closes the stream.

#### Problem statement

**SITUATION:**

The live stream from Chapter 3 and the retry and poll paths from Chapter 2 were built before there were users. An `EventSource` cannot send custom headers, so the stream has to authenticate with the session cookie or another mechanism you choose. A session that expires or logs out while a stream is open must not keep receiving events.

**YOUR TASK:**

1. The stream route requires a session and enforces trip ownership, using the same **404** rule as the other trip routes.
2. When a session ends (logout or expiry), any open stream for that session is closed on the next heartbeat at the latest.
3. Event ids and `Last-Event-ID` resume only events the caller is allowed to see. A reconnect from another user with a stolen id gets **404**, not the events.
4. Poll and ETag responses are keyed per user, so a cached **304** never answers for a different user.
5. Write a short note in `travelbuddy/README.md` on where the session is checked and why one check per route is not enough.

#### Learning intention

Long-lived connections outlive the request that authorized them, so authorization has to be re-checked during the connection's life. Caches and resume tokens are also data paths: every one of them needs the same ownership rule as the main route.

*Overview (shelf):* The live stream, resume, and caching paths must respect who is signed in and close when the session ends.

---

## Chapter 5 — Friend App Checklist

**Chapter intention.** A friend wiring a small mobile client sends an integration checklist. Fix planted regressions until it is green — the behaviour contract across Ch1–4 at once.

**What learners should leave with.** Partner/client APIs are graded by many contracts together. Regressions cluster around status, paging, idempotency, versioning, and the live stream.

### Capstone: Pass the Friend App Checklist

- **Pack id:** `api-15-fantasyxi-api-review`
- **Difficulty:** L2
- **Brief:** Pass the friend-app Submit checklist without weakening the tests.

#### Problem statement

**SITUATION:**

A friend is wiring a small mobile client to your TravelBuddy API — same trips and stops, not the browser UI. They sent an integration checklist. It fails: wrong statuses, missing `Location`, offset paging bugs, double-created stops on retry, free-text `when` instead of `date_at`, weak errors, and a stream that never fires.

This is not a greenfield rewrite. The planted surface on `travelbuddy/` has regressions covering Chapters 1–4. Fix it until **Submit**'s friend-app checklist is green.

**YOUR TASK:**

1. Run the planted friend-app checklist and read the failure report.
2. Fix the API until the checklist exits 0.
3. Do not weaken the checklist (no editing it unless a ticket allows fixtures only).

#### Learning intention

Capstone: repair honesty, Problem Details, cursors, idempotency, ETags, v2 fields, ownership checks, and a light SSE smoke without weakening the checklist.

*Overview (shelf):* A friend's mobile client checklist fails on status, paging, idempotency, versioning, and the live stream — fix the API.

---
