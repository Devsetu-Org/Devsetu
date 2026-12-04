# TravelBuddy — HTTP & APIs lab guide

Product story, problem statements, and learning intentions for Software Engineer → **HTTP & APIs**.

**Product.** TravelBuddy — a travel companion (trips, day stops, a light profile). You build the **backend**; the **frontend** (and later a friend / mobile client) calls it.

**Stack.** Python · FastAPI + uvicorn · in-memory store · `TRAVELBUDDY_PORT` (default `8080`) · CORS frontend `http://localhost:5173`.

**Arc.**

| Ch | Theme | What it is |
| --- | --- | --- |
| 1 | From HTTP to REST APIs | Raw HTTP → listen → API contract → trips + stops → honest responses + error format |
| 2 | Local Chaos While Developing | Importer + retries + rate limits + two tabs + v2 fields |
| 3 | Live Tabs Without Refresh | SSE so the other tab updates |
| 4 | Who Is Asking | AuthN, sessions, cookies, tokens, CORS, AuthZ, and CSRF |
| 5 | Friend App Checklist | Capstone integration checklist |

Pack file ids stay historical (e.g. `api-f1-is-anyone-listening`); only titles and copy change.

---

## Chapter 1 — From HTTP to REST APIs

**Chapter intention.** Get TravelBuddy listening, design its OpenAPI contract, build its REST surface in two steps (trips, then stops + profile), and make its HTTP responses honest and predictable for clients.

**What learners should leave with.** What a backend process is; how REST methods, status codes, headers, and error representations form an API contract; and how to verify that a successful response reflects a real state change.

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

You're building **TravelBuddy**, a travel companion: plan a trip, add day stops (a place for each date), and keep a light profile. The **frontend** will talk to a **backend** — and this backend is the main service for the project.

First job: a basic backend server — a process that stays up and listens for requests from the frontend. There is a starter in `travelbuddy/main.py`, but it prints `not listening yet`, then quits. A program that has quit cannot answer anyone.

To be reachable, a server has to **listen on a port**: a number on the machine where requests arrive. TravelBuddy uses the port in `TRAVELBUDDY_PORT`, which is `8080` unless told otherwise. For now it only needs to listen on `127.0.0.1`. That is how the frontend reaches your backend — it sends its requests to that port.

For this lab, get that process running and answering, including a simple **health check** so you can tell the backend is listening. The frontend will call `GET /health` before it does anything else. No trip routes yet.

**YOUR TASK:**

1. Make the server keep running and listen on `127.0.0.1` at the port in `TRAVELBUDDY_PORT` (default `8080`).
2. Answer `GET /health` with status **200** and JSON `{"ok": true}`.

#### Learning intention

A server is a long-lived process bound to a host and port. Until it listens and answers `/health`, nothing else matters.

*Overview (shelf):* Start building TravelBuddy's backend: keep `travelbuddy/main.py` listening on `127.0.0.1` and make `GET /health` return **200** with `{"ok": true}`.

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
5. Document relevant response headers. In particular, specify the `Location` header returned when a trip or stop is created.
6. Include representative request and response examples. Make sure the list and individual-resource responses use compatible schemas, and that every path parameter is declared and used consistently.

The endpoint list and resource requirements are fixed because the next two labs implement them. The detailed JSON representation, optional fields, and response structure are yours to design. Your contract should be clear enough that another developer could implement it without asking you what each endpoint means.

#### Learning intention

An API contract makes the client-server agreement explicit before implementation. OpenAPI gives that agreement a machine-readable structure, while the design decisions around schemas, status codes, and headers teach you to think from the client's perspective.

*Overview (shelf):* Design the complete TravelBuddy API in OpenAPI before implementation: five trip operations, three stop operations, and two profile operations.

---

### Build the Trips API

- **Pack id:** `api-f2-read-the-request`
- **Difficulty:** L1
- **Brief:** Implement the trips routes with honest status codes and `Location` headers.

#### Problem statement

**SITUATION:**

The TravelBuddy server is up and `GET /health` works. Now the frontend needs something to call — start with **trips**.

TravelBuddy's backend is a **REST API**. The frontend talks to it with a few HTTP methods — `GET`, `POST`, `PATCH`, and `DELETE` — each doing a different kind of operation.

Those methods matter because of the **status code** you return with each response. The frontend reads that number and decides what to show: a **201** and it paints **Saved**, a **404** and it shows **Not found**, a **422** and it highlights the field to fix. Backend and frontend are one flow — the status you pick in the API is the signal the UI reacts to.

Use `travelbuddy/openapi.yaml` from the previous lab as the implementation agreement. The project is small on purpose: `main.py` starts the app, `db.py` holds the in-memory trips, and `trips.py` is where you wire the routes. Two trips are planted: `trip_goa` and `trip_himalaya`. Stops and profile are already described in the contract, but they will be implemented in the next lab.

When you test, walk through every trip operation in the contract.

**YOUR TASK:**

1. Implement these five operations exactly as described in `travelbuddy/openapi.yaml`:
   - `GET /trips` — list trips.
   - `POST /trips` — create a trip.
   - `GET /trips/{trip_id}` — retrieve one trip.
   - `PATCH /trips/{trip_id}` — rename a trip.
   - `DELETE /trips/{trip_id}` — delete a trip.
2. Match the contract's request and response schemas, status codes, and headers. Return the documented **400**, **404**, **405**, **409**, and **422** responses for the corresponding failure cases.
3. Return the `Location` header on trip creation, pointing to the created trip resource.
4. Persist every change: a created or renamed trip must read back with its new state, and a deleted trip must no longer be retrievable.
5. Do not change the contract to fit your implementation. If you find an ambiguity, resolve it in the contract first, then implement the updated agreement.

#### Learning intention

REST shape in the small: resources at URLs, HTTP methods as verbs, status codes as the UI’s signal, `Location` on create.

*Overview (shelf):* Build TravelBuddy's trips REST API from the route table — a small codebase to learn the shape.

---

### Add Stops and Profile

- **Pack id:** `api-f3-check-ins-and-profile`
- **Difficulty:** L1
- **Brief:** Implement stops and profile routes with honest status codes and `Location` headers.

#### Problem statement

**SITUATION:**

The trips API from the last lab is in place. The frontend still needs two more pieces: **stops** (one place per trip per date) and a small **profile** with a display name at the top.

TravelBuddy's backend is still the same **REST API** — `GET`, `POST`, `PATCH`, and `DELETE` for different operations. The complete API was designed in `travelbuddy/openapi.yaml` before implementation began. Helpers are ready in `db.py`. `trips.py` already works; `stops.py` and `profile.py` are stubs.

This lab implements the remaining operations from that same contract. Do not create a second contract or redesign the trip routes. Extend the existing implementation while keeping the trips API working.

**YOUR TASK:**

1. Implement these three stop operations exactly as described in `travelbuddy/openapi.yaml`:
   - `GET /trips/{trip_id}/stops` — list the stops belonging to a trip.
   - `POST /trips/{trip_id}/stops` — add a stop to a trip.
   - `DELETE /stops/{stop_id}` — delete a stop.
2. Implement these two profile operations exactly as described in the same contract:
   - `GET /profile` — retrieve the profile.
   - `PATCH /profile` — update the display name.
3. Match the contract's request and response schemas, status codes, and headers, including **400**, **404**, **405**, **409**, and **422** for the documented failure cases.
4. Return the `Location` header when a stop is created, pointing to the created stop resource.
5. Keep the trip routes from the previous lab working and consistent with the contract. Do not change their behaviour to make the new routes pass.

#### Learning intention

Grow the same API with nested resources (stops under a trip) and a simple profile — without re-teaching REST.

*Overview (shelf):* Add stops and a simple profile to TravelBuddy's REST API; trips already work.

---

### Find Why Saved Stops Disappear

- **Pack id:** `api-01-saved-but-the-ball-is-gone`
- **Difficulty:** L1
- **Brief:** Debug planted faults: honest statuses, `Location`, `Content-Type`, and no off-contract routes.

#### Problem statement

**SITUATION:**

The TravelBuddy frontend has reported several successful actions, but the results do not match what users can retrieve from the API. Four defects have been reported during one test session:

1. **A stop appears saved but is missing.** A user adds the stop **Calangute** to the trip `trip_goa`. The frontend displays **Saved** because the API responds with a success status. The user then opens that trip's stop list with `GET /trips/trip_goa/stops`; Calangute is not in the response. The API acknowledged a create operation that did not persist the stop.
2. **A newly created trip opens a blank page.** The user creates a trip named **Goa Weekend** with `POST /trips`. The API creates the trip and returns a successful response, but does not include the `Location` response header. The frontend uses that header to navigate to the new trip resource, so it has no URL to open.
3. **A request with the wrong body format is accepted.** The frontend sends JSON and labels it `Content-Type: application/json`. During testing, requests with a missing or unsupported `Content-Type` are also accepted, even though this API only supports JSON request bodies.
4. **A stop can be created through an undocumented route.** The route table defines stop creation only as `POST /trips/{trip_id}/stops`. The simulator also exercises a shortcut path that is not in the contract, but the server accepts it and creates a stop anyway.

The API routes from the contract are present, but these defects mean the server's responses cannot be trusted. `travelbuddy/clients/website_sim.py` replays the test session. For each incident, it shows the exact request (method, path, headers, and body), the response received by the frontend, and the resulting in-memory store state. Use those outputs to identify the faulty handler and verify the actual side effect; do not infer success from the status code alone.

**Content-Type** is the request header that tells the server how to interpret the request body. For this API, operations that accept a body support `application/json` only. A missing or unsupported media type must be rejected with **415 Unsupported Media Type**, and the request must not mutate the store.

**YOUR TASK:**

1. Run `travelbuddy/clients/website_sim.py`. For each of the four incidents, record the exact request path and method, the response status and headers, and the relevant store or follow-up-read result. In particular:
   - For **Calangute**, compare the create response with the subsequent `GET /trips/trip_goa/stops` result and the stored stops.
   - For **Goa Weekend**, inspect the create response headers and identify the resource URL the frontend cannot discover.
   - For the media-type incident, compare the request's `Content-Type` with the response and check whether the store changed.
   - For the shortcut route, use the simulator's printed request path to identify the path that is not in the contract. Do not guess the path from the symptom.
2. Fix stop creation so it returns a success status only after the stop has actually been persisted and can be retrieved from `GET /trips/{trip_id}/stops`. If the operation fails, return an appropriate non-2xx status and a JSON error response; do not report **Saved** for a stop that was not created.
3. Fix trip creation so a successful `POST /trips` response includes a `Location` header pointing to the newly created trip resource (for example, the resource path for the trip just created). Apply the same contract rule to successful stop creation: its `Location` must point to the created stop resource. Do not return a success response if the resource was not created.
4. For every operation that accepts a request body, accept `Content-Type: application/json`. Reject a missing or unsupported `Content-Type` with **415** before performing any mutation. Return a JSON error body and verify that the store remains unchanged.
5. Remove the undocumented stop-creation route identified by the simulator. Stop creation must be available only through `POST /trips/{trip_id}/stops`, as defined in `travelbuddy/openapi.yaml`.
6. Run the simulator again. Verify all four incidents are resolved by checking both the HTTP response and the resulting resource state. A successful response alone is not sufficient evidence.

#### Learning intention

An HTTP success status is a promise that the requested operation happened. Clients also depend on response headers such as `Location`, and servers must validate the media type before interpreting a body. Finally, an API's public surface is its documented contract: an undocumented shortcut is still an API route if the server accepts it.

*Overview (shelf):* Investigate four concrete frontend/API mismatches: a stop acknowledged but not stored, a trip created without `Location`, non-JSON bodies accepted, and an undocumented stop-create route. Use the simulator's requests, responses, and store state to prove each fix.

---

### Give Every Error a Consistent Shape

- **Pack id:** `api-04-problem-details-everywhere`
- **Difficulty:** L1
- **Brief:** Return every API error in one machine-readable Problem Details format, including framework-generated errors.

#### Problem statement

**SITUATION:**

The frontend can now call the TravelBuddy API, but every failure looks different. An empty trip name returns `{"error": "bad"}`. A malformed stop date produces the framework's default validation response. A request for a trip that does not exist returns a plain-text **404**. The frontend has to understand several unrelated error shapes just to tell a user what went wrong.

An API should make failures as predictable as successes. **Problem Details** is a standard JSON error representation. For this project, every error response must use the media type `application/problem+json` and include `type`, `title`, `status`, `detail`, and a stable application-specific `code`.

**YOUR TASK:**

1. Define one Problem Details response format for all API errors, using `application/problem+json` and the fields `type`, `title`, `status`, `detail`, and `code`.
2. Convert application errors to this format. Include useful stable codes such as `name_empty`, `trip_not_found`, and `empty_date` where they apply.
3. Convert FastAPI/framework-generated errors—including request validation, unknown paths (**404**), and unsupported methods (**405**)—to the same format.
4. Keep the HTTP status line consistent with the `status` field in the response body.
5. Exercise successful requests and representative failures with `curl` or the supplied API checks. Confirm that errors have the same structure without hiding the specific detail the client needs to display.

#### Learning intention

A consistent error representation lets clients handle failures without knowing which layer produced them. The status code still carries the HTTP-level meaning; Problem Details gives the client a predictable body with a stable code and useful explanation.

*Overview (shelf):* Replace inconsistent error responses with one Problem Details format for application errors, validation failures, unknown paths, and wrong methods.

---

## Chapter 2 — Local Chaos While Developing

**Chapter intention.** Same TravelBuddy REST API under development pressure: a seed importer while you scroll, flaky retries, two tabs editing one trip, and shipping typed fields without breaking old tabs.

**What learners should leave with.** Pagination that survives writes; idempotency for at-least-once clients; optimistic concurrency with ETags; additive API versioning and deprecation.

### Fix the Trip Timeline

- **Pack id:** `api-06-paging-fixtures-that-keep-changing`
- **Difficulty:** L2
- **Brief:** Cursor-page `GET /trips/{id}/stops` under inserts; filters and limit validation included.

#### Problem statement

**SITUATION:**

The trip timeline view shows stops on `trip_timeline`, 20 at a time. While you scroll, a seed importer keeps adding stops: you see some twice and never see others. "Hide visited" shows visited stops anyway. And asking for `?limit=100000` made the server answer with all of it and stall.

Today `GET /trips/{id}/stops` still pages with `?page=` and `?limit=` (offset paging). `travelbuddy/clients/timeline_view.py` scrolls while `travelbuddy/clients/seed_importer.py` inserts, so you can watch the duplicates and skips happen.

**YOUR TASK:**

1. Page with an opaque cursor: `{ "items": [...], "next_cursor": ... }`, and omit `next_cursor` on the last page.
2. Keep a stable order so inserts during scrolling cause no duplicates and no skips.
3. Make `visited` and `date_before` filters work together with paging.
4. Default and cap `limit`; reject bad cursors, bad filters, and a cursor reused with different filters — as Problem Details.

#### Learning intention

Offset pages drift under inserts. Cursors are sort positions; filters and limit caps are part of the contract.

*Overview (shelf):* Offset paging duplicates and skips while a seed importer adds stops — switch to cursor pagination with working filters and a limit cap.

---

### Stop Flaky Retries From Doubling Stops

- **Pack id:** `api-07-the-four-counted-twice`
- **Difficulty:** L2
- **Brief:** Idempotency-Key on create; set-state PATCH; defined second DELETE; no double rows under concurrent retries.

#### Problem statement

**SITUATION:**

On flaky Wi-Fi the frontend retries any request that is slow to answer. Three things went wrong in one afternoon: a stop for "Calangute" was created twice; marking a stop visited came back unvisited; deleting a stop showed an error page even though the stop was gone.

A method is **safe** when reading changes nothing (`GET`). A method is **idempotent** when doing it twice ends the same as doing it once (`PUT`, `DELETE`, a `PATCH` that sets a value). `POST` is neither — that is why create needs help.

`travelbuddy/clients/flaky_wifi.py` drops responses and retries. It also fires two identical creates at the same moment.

**YOUR TASK:**

1. Require an `Idempotency-Key` on stop create; a retry with the same key and body replays the first response without creating anything.
2. Treat the same key with a different body as a conflict, and make sure a request whose twin is still running does not create a second stop.
3. Make marking a stop visited idempotent — the frontend sends the value it wants (`{"visited": true}`), not "flip it".
4. Give a repeated `DELETE` a defined, non-crashing answer.

#### Learning intention

Safe vs idempotent methods. Idempotency-Key on create; set-state PATCH (not toggle); defined second DELETE.

*Overview (shelf):* Flaky retries double creates, undo a toggle, and crash a second delete — make create, mark-visited, and delete safe to retry.

---

### Slow Down the Hammering Client

- **Pack id:** `api-05-too-many-stops`
- **Difficulty:** L1
- **Brief:** Rate-limit stop creation per user with `429`, `Retry-After`, and Problem Details; make the flaky client back off instead of hammering.

#### Problem statement

**SITUATION:**

After the retry fixes, a different problem appeared. A buggy client on a slow connection kept retrying stop creation as fast as it could, and one user created 300 stops in a minute. The server accepted every one, and the timeline filled with junk.

Retries need two sides. The client should back off, and the server should say when it is allowed to try again.

**YOUR TASK:**

1. Limit `POST /trips/{id}/stops` to 10 requests per user per minute. Use any simple counter that resets each window.
2. When the limit is exceeded, return **429** as Problem Details with `code` `rate_limited`, and a `Retry-After` header in seconds.
3. Make sure a rejected request creates nothing and does not count as a stop.
4. Reads (`GET`) are not limited in this lab.
5. Change `travelbuddy/clients/flaky_wifi.py` so it reads `Retry-After` on a **429** and waits that long before its next attempt. It must still give up after its capped attempt count.

#### Learning intention

**429** is a status the client can act on, and `Retry-After` tells it how long to wait. A server that only returns errors forces clients to guess, and a client that ignores the header turns a slowdown into an outage.

*Overview (shelf):* A buggy client floods stop creation — rate-limit writes with 429 and Retry-After, and make the retrying client wait.

---

### Two Tabs Editing One Trip

- **Pack id:** `api-08-two-organisers-one-fixture`
- **Difficulty:** L2
- **Brief:** ETag on trips and stops; stale If-Match → **412**; unchanged poll → **304**; expose ETag to the browser.

#### Problem statement

**SITUATION:**

Two browser tabs both opened "Goa week". One renamed it; the other changed the description a minute later from a stale tab — the rename vanished. Meanwhile, every open tab re-downloads the whole stop list every 5 seconds, even when nothing changed, and the server is mostly busy sending the same bytes.

An **ETag** is a version tag for one representation of a resource. The client sends it back to say "only if it is still this version."

`travelbuddy/clients/two_tabs.py` replays the stale writer. `travelbuddy/clients/poller.py` polls every 5 seconds and counts bytes.

**YOUR TASK:**

1. Send an `ETag` on trip and stop reads and on successful writes.
2. Refuse writes that do not send an `If-Match` header with **428** Precondition Required, and writes based on an old version with **412**, without changing anything.
3. Answer a poll for an unchanged stop list with no body; any change to a stop on the trip must change the trip's tag.
4. Let the frontend's JavaScript read the tag (expose `ETag` to the browser).

#### Learning intention

One ETag idea fixes lost updates (If-Match → 412) and cheap polls (If-None-Match → 304). Collection version depends on members.

*Overview (shelf):* Lost updates on a shared trip and wasteful polling — one ETag idea fixes both If-Match writes and If-None-Match polls.

---

### Ship v2 Without Breaking Old Tabs

- **Pack id:** `api-09-overs-is-not-a-number`
- **Difficulty:** L2
- **Brief:** Path-version the API; v1 deprecated with `when`; v2 with `date_at`; same store; chapter behaviours intact.

#### Problem statement

**SITUATION:**

Stops store `when` as free text (`"tomorrow morning"`), so the timeline cannot sort or compare them. The new frontend wants `date_at` as an ISO-8601 timestamp. But old builds keep calling the unversioned routes and keep sending `"tomorrow morning"`.

Plan: `/v2/...` speaks `date_at`; `/v1/...` and the old unversioned routes keep speaking `when`, warn that they are going away, and read and write the **same** stops. A planted phrase parser in `travelbuddy/when.py` maps familiar phrases to timestamps.

`travelbuddy/clients/old_tab.py` and `travelbuddy/clients/new_site.py` work the same trip at the same time.

**YOUR TASK:**

1. Serve `/v2/...` with `date_at` (ISO-8601 with offset) and no free-text when field.
2. Keep `/v1/...` and the unversioned routes working with `when`, marked deprecated with a sunset date and a link to the migration note.
3. Store one value: a v1 write shows up correctly in v2 and the other way round; an unparseable v1 `when` is a field error.
4. Keep paging, idempotency, ETags, and Problem Details working on both versions; unknown versions are not found.

#### Learning intention

Path versioning: `/v2` typed `date_at`, `/v1` free-text `when` deprecated, one store. Old clients are a fact. Ch2 checkpoint.

*Overview (shelf):* Ship `/v2` with typed `date_at` while `/v1` and unversioned routes keep free-text `when`, share one store, and stay deprecated — without breaking Chapter 1–2 behaviour.

---

## Chapter 3 — Live Tabs Without Refresh

**Chapter intention.** Stop hammering poll loops. Push stop changes to the other tab over SSE, then keep that stream honest when the connection drops.

**What learners should leave with.** Push vs poll for live UI state; stream scoping; event ids, heartbeats, and forward-only resume.

### Update the Other Tab Without Refresh

- **Pack id:** `api-13-live-score-without-refresh`
- **Difficulty:** L1
- **Brief:** SSE stream per trip; subscribers get events when stops change.

#### Problem statement

**SITUATION:**

You have TravelBuddy open in two browser tabs on the same trip. You add a stop in one tab; the other still shows the old list until you hit refresh. The frontend has been polling `GET /trips/{id}/stops` every second, and that hammering is getting loud.

**SSE** (Server-Sent Events) is a one-way stream from the backend to the browser: the tab keeps a connection open and the server pushes events when something changes — no refresh, no busy poll loop.

`travelbuddy/clients/trip_simulator.py` creates and updates stops while a second client should receive those changes on the stream.

**YOUR TASK:**

1. Let a tab connect to a live stream scoped to one trip.
2. When a stop is created or updated, subscribers on that trip receive an event with the stop id and useful snapshot fields.
3. Reject a stream for an unknown trip with a clear error.
4. The stream must work without polling. Polling may remain as a fallback, but the checks in this lab exercise the stream only.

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

The other-tab stream from the last lab works on a stable connection. On flaky networks the tab drops mid-trip, misses a few stop updates, then reconnects. Today a reconnect either shows nothing new or replays the whole trip and flickers duplicates.

Each SSE event should carry a stable **id**. On reconnect the tab sends the last id it saw (`Last-Event-ID` or `?after=`). The backend resumes **forward only** — catch up on what was missed, no duplicates of what it already applied. Periodic **heartbeats** keep the connection honest so a half-dead tab notices.

`travelbuddy/clients/metro_tab.py` drops the connection, lets events pile up, then reconnects with the last id.

**YOUR TASK:**

1. Send periodic heartbeats on the stream.
2. Give every event a stable id.
3. Reconnect with the last id resumes forward only — no duplicates of already-seen events.
4. If the id is too old or unknown, either replay from a safe snapshot or ask for a full snapshot — pick one behaviour and stick to it.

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

`travelbuddy/clients/browser_sim.py` sends preflight and credentialed requests from `http://localhost:5173`, and also tests a different origin that must remain blocked.

**YOUR TASK:**

1. Allow the frontend origin `http://localhost:5173` to call the API with credentials. Do not use a wildcard origin.
2. Handle the browser's preflight request and allow only the methods and headers the frontend actually uses.
3. Configure the frontend request to include credentials so the session cookie is sent, and configure the API response to allow credentials.
4. Ensure a different origin is not granted access. Do not treat CORS as a substitute for login or authorization checks.
5. Run `browser_sim.py` and verify the allowed origin, preflight response, credentialed request, and rejected origin.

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

`travelbuddy/clients/evil_page_sim.py` sends the same forged request the way a hostile page would.

**YOUR TASK:**

1. Set the session cookie to `HttpOnly`, `Secure` (on localhost, use the local-dev exception and document it), and `SameSite=Lax` or stricter.
2. Issue a CSRF token at login and return it in the login response body. The browser sends it back in an `X-CSRF-Token` header on every state-changing request (`POST`, `PATCH`, `DELETE`).
3. A state-changing request with a missing or wrong CSRF token returns **403** as Problem Details with `code` `csrf_failed`. The request changes nothing.
4. Safe methods (`GET`) do not require the token.
5. Run `evil_page_sim.py` and show that its requests are rejected. Run the normal frontend simulator and show it still works.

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
- **Brief:** Make friend_app_checklist.py exit 0 without weakening the tests.

#### Problem statement

**SITUATION:**

A friend is wiring a small mobile client to your TravelBuddy API — same trips and stops, not the browser UI. They sent an integration checklist. It fails: wrong statuses, missing `Location`, offset paging bugs, double-created stops on retry, free-text `when` instead of `date_at`, weak errors, and a stream that never fires.

This is not a greenfield rewrite. The planted surface on `travelbuddy/` has regressions covering Chapters 1–4. Fix it until `travelbuddy/clients/friend_app_checklist.py` exits 0.

**YOUR TASK:**

1. Run the planted friend-app checklist and read the failure report.
2. Fix the API until the checklist exits 0.
3. Do not weaken the checklist (no editing it unless a ticket allows fixtures only).

#### Learning intention

Capstone: repair honesty, Problem Details, cursors, idempotency, ETags, v2 fields, ownership checks, and a light SSE smoke without weakening the checklist.

*Overview (shelf):* A friend's mobile client checklist fails on status, paging, idempotency, versioning, and the live stream — fix the API.

---
