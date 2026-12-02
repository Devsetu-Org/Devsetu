# Software Engineering track

Software Engineer domain. Shelf: `frontend/src/constants/playCatalog.ts` → `software-engineer`.

**North star.** You build backend services. The infrastructure is up. You write the code — APIs, data stores, async workers, caching, auth. This is the application layer.

**Story (target).** **22 Yards** — cricket scoring + live scores (Cricbuzz × CricHeroes). Services: `match-service`, `scoring-service`, `scorecard-service`, `commentary-service`, `stats-service`, `notify-service`, `partner-feed`. Learner is Ada on the backend team.

**Story (shipped today).** Subtrack 1 **Git** uses **TaskBuddy** / `taskbuddy` (beginner squad of four). Canonical map for the rest: repo-root [`SWE_CURRICULUM.md`](../../../SWE_CURRICULUM.md). HTTP & APIs: [`SWE_HTTP_APIS_CURRICULUM.md`](../../../SWE_HTTP_APIS_CURRICULUM.md). Databases (22 Yards `data-*`): [`SWE_DATABASES_CURRICULUM.md`](../../../SWE_DATABASES_CURRICULUM.md). Shelf **SQL** (`db-01`…`db-18`) is the QuickBite query refresher — not the Databases subtrack.

**Distinction from other tracks.**
- DevOps runs the box and the container
- Platforms runs the cluster  
- Data Engineer writes batch pipelines
- Distributed Systems builds protocols
- **Software Engineering writes the services**

---

## Subtrack Overview

| # | Subtrack | Labs | Focus | Status |
| --- | --- | --- | --- | --- |
| 1 | **Git** | 22 | Version control, branching, merging, collaboration | Shipped (TaskBuddy story) |
| 2 | **HTTP & APIs** | 15 | Status/headers/CORS, REST, idempotency, gRPC, live score | Specced; **api-01** scaffolded (Python + Go variants, admin) |
| 3 | **Databases** | 26 | Relational + non-relational in the app | Specced; **Ch1** data-01…04 shipped (admin) |
| 4 | **Security** | 13 | AuthN / AuthZ | Mapped |
| 5 | **Caching** | 11 | HTTP + Redis, stampede, tenant-safe keys | Mapped |
| 6 | **Queues & Workers** | 12 | Async jobs, outbox, fairness | Mapped |
| 7 | **Pub/Sub & Events** | 10 | Fan-out, ordering, partner webhooks | Mapped |
| 8 | **System Design Capstones** | 6 | End-to-end / load / chaos | Mapped |
| **Total** | | **114** | | |

```text
Git → HTTP & APIs → Databases → Security → Caching → Queues → Pub/Sub → Capstones
```

---

## Subtrack 1 — Git

**Job.** You share code with your squad. Branches, commits, merges, and recovering from mistakes.

**Shape.** `sandboxType: linux` on a `dev-box`. Setup plants a **bare team remote** at `/srv/git/taskbuddy.git` and exposes it over SSH as `learner@git.taskbuddy.local:...` (`/etc/hosts` maps that hostname to this pod's IP; sshd + planted learner keys). git-01 teaches **clone → commit → push** onto `main`; every later lab with a forge remote installs an `update` hook that **rejects direct pushes to `main`** (`seed_finish` → `protect_remote_main`; git-01 sets `ALLOW_PUSH_MAIN=1`; git-19 fork origin also allows main push). No forge UI. Graders read local and remote state via `in_box`. Helpers: `backend/challenges/git/_lib/lab.sh`. Lab numbers 600–619, 638–639 (605 retired into git-05; 620–637 are SQL refresher); packs in `backend/challenges/packs/git-*.json`.

**World.** **TaskBuddy** — a simple to-do list app built by Ada Learner, Ananya (lead), Rohan, and Meera. Repo `~/taskbuddy`. Beginner-friendly product words; no tenants / staging / deploy jargon.

**Blogs.** Ten topic blogs (`frontend/src/constants/gitReadings.ts`, B0–B9) sit on the Git shelf like Kubernetes — not chapter books. Header icons: roadmap (blogs↔labs), blogs list, leaderboard. Figures are CSS/SVG animations in `GitReadingAnims.tsx` (not static JPGs). **B1** is an informative map of Git hosts (no related labs). Former ship/branches/merge/… posts are B2–B9 (slugs unchanged). Teaching copy stays generic (see `git-blogs-generic-scenarios.mdc`); labs own the TaskBuddy plot.

| Blog | Slug | Related labs |
| --- | --- | --- |
| B0 Why Git exists | `why-git` | git-01 |
| B1 Where teams host Git today | `git-hosting-today` | — (informative only; no lab gate) |
| B2 Ship your first change | `ship-your-first-change` | git-01 |
| B3 Branches, atomic commits, and amend | `branches-atomic-amend` | git-02, git-03, git-04 |
| B4 Merging | `merging` | git-05 |
| B5 Rebase | `rebase` | git-07, git-08 |
| B6 Cherry-pick | `cherry-pick` | git-09 |
| B7 Undo & recover | `undo-and-recover` | git-10, git-11 |
| B8 Bisect, blame, stash | `bisect-blame-stash` | git-12–14, git-16, git-17, git-21 (+ points to git-15) |
| B9 Tags, remotes & hooks | `tags-remotes-hooks` | git-18, git-19, git-20, git-22 |

### Chapter 1: Commits and Branches (4 labs)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| git-01 | Clone, Commit, and Push | L0 | Open (`finalized: true`, #600) — join the TaskBuddy squad; clone `learner@git.taskbuddy.local:/srv/git/taskbuddy.git`; set identity; turn on `edit_tasks` and `delete_tasks`; commit; push `main`; remote matches HEAD. |
| git-02 | Branch the Max-Tasks Fix into Atomic Commits | L1 | Open (#601) — `max_tasks = 0` on `main`; three-file dirty tree; open `fix/max-tasks`, land config/README/`main.py` as 3 atomic commits, push the branch; `main` tip unchanged. |
| git-03 | Untrack the Leaked Local Env | L1 | Open (#602) — on `fix/max-tasks`, committed `.env.local` + untracked `.cache/`; untrack, ignore, push; leave main alone. |
| git-04 | Amend the Tip on fix/max-tasks | L0 | Open (#603) — lab-2 world: `fix/max-tasks` already pushed with 3 commits; forgotten writeup `docs/max-tasks.md`; amend tip (no 4th commit); get rewritten tip onto origin; `main` untouched. |

### Chapter 2: Merging and Rebasing (4 labs)

New TaskBuddy story (not the Ch1 `fix/max-tasks` thread): **due dates, categories, CSV export, and an empty-list hotfix onto release/1.0** on `~/taskbuddy`. No PR UI — labs end at push of the feature branch where that is the workflow.

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| git-05 | Sync Due Dates with Main | L1 | Open (#604) — start on outdated `main`; fetch Rohan's remote-only `feature/due-dates` + advanced `main`; merge main into feature, resolve, push feature; leave `main` alone. |
| git-07 | Rebase Categories Onto Main | L1 | Open (#606) — start on `main`; fetch `feature/categories` from origin; rebase onto `main` (README conflict), `--force-with-lease` push; leave main alone. |
| git-08 | Squash CSV Export WIP Into Two Commits | L1 | Open (#607) — start on `main`; fetch noisy `feature/export-csv` from origin; squash → 2 clear commits; `--force-with-lease` push; leave main alone. |
| git-09 | Land the Empty-List Hotfix on Release 1.0 | L2 | Open (#608) — Meera's empty-list HOTFIX on `main` (above unreleased streaks work) → apply only that fix onto `release/1.0` (conflict in `src/tasks.py` — keep her safe clamp), push origin; leave main alone; optional `~/answers/hotfix-sha`. |

### Chapter 3: History and Recovery (5 labs)

New TaskBuddy subplot (not Ch1 max-tasks or Ch2 due-dates / categories / CSV / cherry-pick): **reminders, repeat tasks, and TaskBuddy health checks** on `~/taskbuddy`. Same teaching mechanics (revert / reflog / bisect / blame / pickaxe restore); no PR UI. Host rejects direct pushes to `main` (except git-01). git-10: fix branch + revert + push for review onto `main`.

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| git-10 | Revert the Silenced Reminders | L1 | Open (#609) — reminders off on shared `main`; open `fix/reenable-reminders`, `git revert` under Meera's due-date SLA helper (`src/due_date_sla.py`), push branch for merge onto `main`; leave main alone. |
| git-11 | Recover Lost Repeat Tasks | L2 | Open (#610) — repeat-tasks committed on `feature/repeat-tasks`, lost to `reset --hard` before push; recover onto the feature, push for review; leave `main` alone. |
| git-12 | Bisect the Broken Task Check | L2 | Open (#611) — TaskBuddy health check (`./check.sh`) fails on main but passed at `v1.0`; exactly one spilled commit among ~18; find first bad SHA → `~/answers/bad-commit`; grade 120s. |
| git-13 | Blame the Reminder Minutes | L1 | Open (#612) — Ananya needs who last changed `REMINDER_MINUTES_BEFORE` in `src/reminders.py`; email → `~/answers/author-email`; investigation only. |
| git-21 | Restore the Deleted Reminder Format Helper | L2 | Open (#638) — `format_reminder` gone after cleanup; restore only `src/reminder_format.py` on `fix/restore-reminder-format` (other tip files stay); push; leave main alone. |

### Chapter 4: Collaboration (4 labs)

Primary TaskBuddy subplot: **share list with a friend** on `~/taskbuddy` — share-link TTL, redeem codes, and docs (stash / per-developer branches / detached-HEAD capstone). **git-17** uses a separate **sync to phone** beat so worktree is not a second pass of the share TTL hotfix. No PR UI. Hotfixes ride fix branches (host denies direct `main` push).

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| git-14 | Stash Share WIP for the TTL Hotfix | L1 | Open (#613) — dirty share-banner WIP on `feature/share-list`; set aside, land `fix/share-ttl-72` (TTL 72), push, restore WIP; leave main alone. |
| git-16 | Bring Meera's Share Branch Into Yours | L1 | Open (#615) — Meera finished `feature/share-list-meera` (code + README) and left; fetch into `feature/share-list-ada`; code merges clean, README keeps both notes; push your branch; leave main alone. |
| git-17 | Parallel Sync Hotfix with a Worktree | L2 | Open (#616) — dirty backoff WIP on `feature/sync-phone`; second working copy for `fix/sync-timeout-30` (timeout 30s), push, remove copy; WIP intact; leave main alone. |
| git-15 | Capstone: Untangle the Share Merge Mess | L2 | Open (#614) — detached HEAD + orphan share README + conflicting share merge + `.orig/.rej`; end clean on `main` with TTL 168; grade 120s. |

### Chapter 5: Releases, Hooks & Remotes (4 labs)

TaskBuddy release mechanics on the same host: annotated tags, fork↔upstream remotes, local `commit-msg` hook, and scrubbing a secret from unpushed history. No PR UI.

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| git-18 | Tag 2.0.0 and Cut a 1.0 Patch Branch | L1 | Open (#617) — annotate+push `v2.0.0` on main tip; from `v1.0.0` cut `hotfix/1.0.1`, patch health interval=60 + VERSION 1.0.1, push; leave main tip alone. |
| git-19 | Sync Your Fork with Upstream | L1 | Open (#618) — add org `upstream` (`taskbuddy-upstream.git`), ff-only sync `main`, push fork `origin` main; `fetch --prune` drops deleted `origin/feature/pastel-theme`. |
| git-20 | Block Bad Commits with a Hook | L2 | Open (#619) — executable `.git/hooks/commit-msg` requiring `TB-<digits>` subject; commit on `fix/hook-ticket-prefix`, push; leave main alone. |
| git-22 | Scrub the API Key Before First Push | L2 | Open (#639) — `TASKBUDDY_API_KEY` mid-stack on unpushed `feature/share-docs`; rewrite so no commit contains it; keep share work; push; leave main alone. |

---

## Shelf — SQL (QuickBite refresher)

**Job.** SQL fluency on a planted QuickBite schema — queries, plans, a light migration, jsonb. Not the 22 Yards Databases subtrack (`data-*`).

**Shape.** `sandboxType: linux` on a `dev-box`. **PostgreSQL** via `ensure_postgres`; DB `quickbite`, role `learner`. Answers under `~/answers/`. Helpers: `backend/challenges/databases/_lib/lab.sh`. Shelf panel id **`sql`**; pack `category: sql`.

**Status.** All 18 labs are **Open** (`finalized: true`, `visibleTo: users`). Lab numbers 620–637. Free: db-01, db-02.

### Chapter 1: SQL Fundamentals (5 labs)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| db-01 | Your First SELECT | L0 | Open — SELECT id, status, total for a seeded business date → `~/answers/query.sql`. |
| db-02 | WHERE with Multiple Conditions | L0 | Open — pending orders above a per-session ₹ threshold, newest first → `~/answers/query.sql`. |
| db-03 | JOIN Orders to Customers | L1 | Open — inner join orders to customers over a date window (order_id, name, email). |
| db-04 | LEFT JOIN: Find Orphan Records | L1 | Open — orders with a NULL or dangling customer_id. LEFT JOIN, WHERE customer IS NULL. |
| db-05 | Aggregations: Daily Revenue | L1 | Open — SUM(total) and COUNT per day over a window, cancelled excluded. |

### Chapter 2: Intermediate SQL (5 labs)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| db-06 | GROUP BY and HAVING | L1 | Open — customers with more than N orders (N per session). GROUP BY + HAVING. |
| db-07 | Subquery: Orders Above Average | L1 | Open — orders above the window average. Subquery in WHERE. |
| db-08 | Window Functions: Running Total | L2 | Open — running spend for three seeded customers. SUM() OVER (PARTITION BY ... ORDER BY ...). |
| db-09 | CTE: Readable Complex Query | L1 | Open — per-customer settlement summary with ≥2 CTEs; avoid item fan-out. |
| db-10 | INSERT, UPDATE, DELETE Safely | L1 | Open — INSERT ... RETURNING id (→ `new_order_id.txt`), targeted UPDATE, soft-delete cancelled. Graded on DB state. |

### Chapter 3: Transactions and Performance (5 labs)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| db-11 | Transactions: Transfer Money | L2 | Open — atomic wallet transfer in `~/answers/transfer.sql`; grader runs it with enough funds and with too little (rollback). |
| db-12 | Add an Index: Speed Up Search | L2 | Open — 300k orders, no index. Add `orders(customer_id)` index; grader checks catalog + live EXPLAIN. |
| db-13 | EXPLAIN: Read the Query Plan | L2 | Open — filter + ORDER BY + LIMIT query. Composite index so the plan has no Seq Scan or Sort; save EXPLAIN to `~/answers/plan.txt`. |
| db-14 | N+1: One Query Instead of Fifty | L2 | Open — legacy script issues 51 queries; replace with one LEFT JOIN statement (orders without items kept). |
| db-15 | Schema Migration: Add a Column | L1 | Open — `~/answers/migration.sql`: add `delivery_instructions TEXT` + backfill; grader drops the column and replays it twice (idempotent). |

### Chapter 4: NoSQL Patterns (3 labs)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| db-16 | Document Store: Order as JSON | L1 | Open — `order_docs` jsonb (Postgres stand-in for MongoDB). Insert a nested order, query by nested fields. |
| db-17 | When SQL, When NoSQL | L2 | Open — `~/answers/recommendation.md`: relational vs document for two session-picked patterns; graded on structure, choices, and keywords. |
| db-18 | Capstone: Settlement Report | L2 | Open — daily report over customers, orders, order_items, payments with CTEs, running total, RANK; compared to reference, < 2 s. |

---

## Subtrack 2 — HTTP & APIs

**World.** Same **TaskBuddy** product as Git. Ada's squad grows **one** backend (`taskbuddy/`) so the website can share lists across browsers. Partner: **CampusHub** (college portal). A second process (`reminders/`) appears only in the gRPC chapter.

**Job.** Own the HTTP APIs the website and partners call — start monolithic; add service-to-service RPC later.

**Shape.** `sandboxType: code-lab` — Spark DE–style coding workspace (`CodeLabWorkspace`: editor + Submit + Progress/Logs/Test cases). Multi-language starters (**Python = FastAPI + uvicorn**, Go = `net/http`). Runner needs `projects-lab:v0.3+`; LSP needs `zuban-lsp:v0.2+`. Auth stubbed; real AuthN/AuthZ is Subtrack 4. **Full track** (api-f1…f3, api-01…15) is on this runtime (admin).

**Full specs.** Repo-root [`SWE_HTTP_APIS_CURRICULUM.md`](../../../SWE_HTTP_APIS_CURRICULUM.md) (Situation, planted setup, tasks, grading, pack slugs).

### Chapter 1: Your first server (3)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| api-f1 | Start the TaskBuddy Server | L0 | Starter quits on launch; keep `taskbuddy/` listening on loopback and answer `GET /health` → 200 `{"ok": true}`. |
| api-f2 | Read the Request | L0 | Route `GET /lists/{id}` — 200 / 404 / 405. |
| api-f3 | Send JSON Back | L0 | `POST /lists/{id}/tasks` → 201 JSON task; bad JSON → 400. |

### Chapter 2: HTTP semantics (2)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| api-01 | "Saved" but the Task Is Gone | L0 | Handler returns 200 on failure; fix status codes the website trusts. |
| api-02 | Headers the App Depends On | L1 | `Content-Type`, `Accept`, `Location` on create list. |

### Chapter 3: REST resource design (7)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| api-04 | Design the Lists Resource | L1 | REST lists: 201/404/409/422. |
| api-05 | Errors the App Can Act On | L1 | RFC 9457 Problem Details + stable `code`. |
| api-06 | Paging a List That Keeps Growing | L1 | Cursor pagination under concurrent inserts. |
| api-07 | The Task Added Twice | L2 | `Idempotency-Key` on `POST /tasks`. |
| api-08 | Two Friends, One List | L2 | ETag + `If-Match` → 412. |
| api-09 | `due: "tomorrow 5pm"` Is Not a Date | L2 | v1 deprecate free-text `due`; v2 `due_at`. |
| api-03 | Let the Website Call the API | L1 | CORS for `app.taskbuddy.local` with credentials; no `*`. |

### Chapter 4: Service-to-service RPC (3)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| api-10 | gRPC: Ask the Reminder Service | L1 | Proto + `GetReminders`. |
| api-11 | One Slow Service Hangs Every List | L2 | Deadlines; retry only retryable codes. |
| api-12 | Evolve the Proto Safely | L2 | Additive fields, `reserved`, old+new clients. |

### Chapter 5: Realtime + capstone (3)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| api-13 | Shared List Without Refresh | L1 | SSE or WebSocket push per shared list. |
| api-14 | Tabs on the Metro | L2 | Heartbeats, reconnect, resume from last event id. |
| api-15 | Capstone: CampusHub API Review | L2 | Partner checklist across status, paging, idempotency, versioning. |

---

## Subtrack 3 — Databases (22 Yards)

**Job.** How a database lives inside an application — migrations as files, repository SQL, transactions — then polyglot stores. Not the SQL query refresher.

**Shape.** `sandboxType: code-lab` (same chrome as HTTP). Python/Go `match-service` with `migrations/*.up.sql`, migrate-on-boot, `repo/` SQL. Submit starts learner-owned Postgres on `projects-lab:v0.2+`, migrates, probes HTTP + catalog. Helpers: `backend/challenges/data-stores/_lib/`. Shelf panel **`databases`**. Lab numbers **655–679**.

**Shelf order.** Git → HTTP & APIs → Databases (numbered path). SQL fluency is Databases Chapters 1–3 (no separate SQL card).

**Full specs.** Repo-root [`SWE_DATABASES_CURRICULUM.md`](../../../SWE_DATABASES_CURRICULUM.md).

**Status.** Chapter 1 shipped as code-labs (admin / not finalized): data-01…04. Requires `projects-lab:v0.2` (Postgres + psycopg2).

### Chapter 1: Schema from cricket rules (4)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| data-01 | Open the Connection | L0 | Empty server → create `yards` + bootstrap schema → `/db/ping`. |
| data-02 | Model 22 Yards | L1 | Write `0001_init` migration; FKs + multi-season squads. |
| data-03 | Let the Database Say No | L1 | Constraints migration + map unique violation → HTTP 409. |
| data-04 | The Score That Drifted | L2 | Keep `total_runs` honest in the same DB transaction as the ball insert. |

---

## Subtrack 4 — Async (legacy draft)

**Job.** You handle work that doesn't need immediate response. Queues, workers, and scheduled jobs.

**Shape.** `async-lab` — Redis (or RabbitMQ) for queues. Pre-built worker framework.

### Chapter 1: Message Queues (4 labs)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| async-01 | Publish Your First Message | L0 | Order created → publish to `orders.created` queue. See it in queue UI. |
| async-02 | Consume and Process | L0 | Worker reads from queue, sends notification email, acknowledges. |
| async-03 | Acknowledge After Success | L1 | Process, then ack. If worker dies mid-process, message redelivered. |
| async-04 | Reject and Dead Letter | L1 | Invalid message → reject → goes to DLQ. Alert on DLQ depth. |

### Chapter 2: Pub/Sub Patterns (4 labs)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| async-05 | Fanout: Multiple Consumers | L1 | Order created → notification service AND analytics service both receive. |
| async-06 | Topic Routing | L2 | `orders.created.restaurant.123` → only workers subscribed to that restaurant. |
| async-07 | Request-Reply Pattern | L2 | Sync-over-async: send request, wait for correlated response on reply queue. |
| async-08 | Exactly-Once: Idempotent Consumer | L2 | Same message delivered twice. Consumer checks idempotency key, processes once. |

### Chapter 3: Background Workers (3 labs)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| async-09 | Long-Running Job | L1 | Generate settlement report. Queue job, worker runs for 30s, stores result. |
| async-10 | Job Progress and Status | L1 | Update progress (10%, 50%, 100%). Client polls status endpoint. |
| async-11 | Retry with Backoff | L2 | External API fails. Retry 3 times with exponential backoff. Then DLQ. |

### Chapter 4: Scheduled Jobs (3 labs)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| async-12 | Cron: Nightly Settlement | L1 | Run at 2am daily. Lock to prevent double-run. Log start/end. |
| async-13 | Distributed Lock | L2 | Multiple instances. Only one runs the cron job. Redis lock with TTL. |
| async-14 | Capstone: Order Reminder Pipeline | L2 | Order pending > 1 hour → queue reminder → worker sends push → record sent. |

---

## Subtrack 5 — Caching

**Job.** You make things fast. Redis for caching, sessions, and rate limiting.

**Shape.** `cache-lab` — Redis + application code. Slow endpoints to speed up.

### Chapter 1: Redis Fundamentals (3 labs)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| cache-01 | SET and GET | L0 | Store restaurant menu in Redis. Retrieve it. See TTL. |
| cache-02 | Data Types: Hash and List | L0 | User cart as hash. Recent orders as list. HSET, HGET, LPUSH, LRANGE. |
| cache-03 | Expiration and TTL | L1 | Menu cache expires in 5 minutes. Check TTL, refresh before expiry. |

### Chapter 2: Caching Patterns (4 labs)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| cache-04 | Cache-Aside: Restaurant Menu | L1 | Check cache → miss → query DB → populate cache → return. |
| cache-05 | Write-Through: Order Status | L1 | Update DB and cache together. Readers always get fresh from cache. |
| cache-06 | Cache Invalidation | L2 | Menu updated. Invalidate cache. Next read gets fresh. Test stale data scenarios. |
| cache-07 | Cache Stampede Prevention | L2 | Cache expires, 100 requests hit DB simultaneously. Lock or probabilistic refresh. |

### Chapter 3: Sessions and Rate Limiting (3 labs)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| cache-08 | Session Store | L1 | Login creates session in Redis. Session ID in cookie. Logout deletes. |
| cache-09 | Rate Limiting: Sliding Window | L2 | 100 requests per minute per user. INCR with TTL. Return 429 when exceeded. |
| cache-10 | Distributed Rate Limiting | L2 | Multiple API instances share Redis. Consistent limits across instances. |

### Chapter 4: Capstone (2 labs)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| cache-11 | Leaderboard: Top Restaurants | L2 | Sorted set by order count. ZADD on each order, ZREVRANGE for top 10. |
| cache-12 | Capstone: Speed Up Order History | L2 | Endpoint takes 2s. Add caching, invalidation on new order. Target < 50ms. |

---

## Subtrack 6 — Auth

**Job.** You know who's calling. Sessions, tokens, and OAuth flows.

**Shape.** `auth-lab` — Auth server + protected APIs. Real login/logout flows.

### Chapter 1: Sessions and Cookies (3 labs)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| auth-01 | Login Creates Session | L0 | POST /login → validate credentials → create session → set cookie. |
| auth-02 | Protected Endpoint | L0 | GET /me requires valid session. No session → 401. |
| auth-03 | Logout Destroys Session | L1 | POST /logout → delete session from store → clear cookie. |

### Chapter 2: JWTs and Tokens (4 labs)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| auth-04 | Issue a JWT | L1 | Login returns JWT with user_id, role, exp. Sign with secret. |
| auth-05 | Validate JWT on Request | L1 | Authorization: Bearer <token>. Verify signature, check expiry. |
| auth-06 | Refresh Tokens | L2 | Access token (15min) + refresh token (7d). Refresh endpoint issues new access. |
| auth-07 | Revoke a Token | L2 | User logs out everywhere. Blacklist or token versioning. |

### Chapter 3: OAuth Flows (3 labs)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| auth-08 | OAuth: Redirect to Provider | L1 | "Login with Google" → redirect with client_id, scope, redirect_uri. |
| auth-09 | OAuth: Handle Callback | L2 | Receive code → exchange for token → fetch user info → create/link account. |
| auth-10 | OAuth: Secure the State | L2 | CSRF protection. State parameter, verify on callback. |

### Chapter 4: Capstone (2 labs)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| auth-11 | Role-Based Access | L2 | Admin vs customer vs rider. Different endpoints allowed per role. |
| auth-12 | Capstone: Full Auth Flow | L2 | Register → login → protected routes → refresh → logout. All working together. |

---

## Subtrack 7 — Testing

**Job.** You prove it works. Unit tests, integration tests, and testing all the services you built.

**Shape.** `test-lab` — pytest or vitest. Pre-built services with partial coverage.

### Chapter 1: Unit Tests (4 labs)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| test-01 | Your First Unit Test | L0 | Test `calculate_total()`. Assert expected output for known input. |
| test-02 | Test Multiple Cases | L0 | Same function, 5 cases: normal, zero, negative, large, edge. |
| test-03 | Test Error Conditions | L1 | Function should raise ValueError on invalid input. Assert exception. |
| test-04 | Parameterized Tests | L1 | 10 cases, one test function. `@pytest.mark.parametrize` or similar. |

### Chapter 2: Mocking (4 labs)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| test-05 | Mock External HTTP Call | L1 | Function calls payment gateway. Mock the HTTP, test success/failure paths. |
| test-06 | Mock the Database | L1 | Repository calls DB. Mock the connection, test query logic. |
| test-07 | Mock Time | L2 | Function uses `now()`. Mock time to test expiration logic. |
| test-08 | Verify Mock Was Called | L1 | Assert the mock was called with expected arguments, expected times. |

### Chapter 3: Integration Tests (4 labs)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| test-09 | Test API Endpoint | L1 | POST /orders, assert 201, assert response body, assert DB has record. |
| test-10 | Test with Real Database | L2 | Spin up test DB, run migrations, test, tear down. No mocks. |
| test-11 | Test Async Worker | L2 | Publish message, wait for worker to process, assert side effect. |
| test-12 | Test Auth Flow | L2 | Login → get token → call protected endpoint → assert 200. |

### Chapter 4: Capstone (2 labs)

| Lab | Title | Diff | Description |
| --- | --- | --- | --- |
| test-13 | Fix the Flaky Test | L2 | Test passes 9/10 times. Find the race condition, fix it. |
| test-14 | Capstone: Test Suite for Order Service | L2 | Write 10 tests covering create, list, update, cancel, edge cases. 80%+ coverage. |

---

## Summary

| Subtrack | Labs | Chapters |
| --- | --- | --- |
| Git | 22 | Commits & Branches → Merging & Rebasing → History & Recovery → Collaboration → Releases |
| HTTP & APIs | 15 | HTTP on the wire → REST → gRPC → Realtime + FantasyXI capstone |
| Databases | 25 | Relational (schema → migrations → pools → txns) → Non-relational (doc / KV / search / polyglot) |
| Security | 13 | AuthN → AuthZ → Trust between systems |
| Caching | 11 | Where caches live → Patterns & bugs → Redis beyond cache |
| Queues & Workers | 12 | Why async → Failure → Throughput & scheduling |
| Pub/Sub & Events | 10 | Fan-out → Delivery → Leaving the building |
| Capstones | 6 | Milestones → India/Pak night → Cascade → Design + ship |
| **Total** | **114** | |

Canonical detail for subtracks 2–8: [`SWE_CURRICULUM.md`](../../../SWE_CURRICULUM.md). Sections below titled "Subtrack 2 — Databases" / Async / Caching / Auth / Testing are **legacy drafts** (QuickBite/order SQL path) and will be replaced; do not implement from them.

---

## Design Principles

1. **You build real things.** Every lab produces working code — not diagrams or descriptions.
2. **Progressive complexity.** L0 = "make it work", L1 = "make it right", L2 = "make it robust".
3. **Capstones integrate.** Final lab in each subtrack combines skills from earlier chapters.
4. **One product story.** 22 Yards for subtracks 2+ (Git re-skin pending); same services deepen each subtrack.
5. **Gradeable behaviour.** HTTP/gRPC probes, store state, load/chaos — not "did you type the command".

---

## Ship Order

```
1. Git              ← Shipped
2. HTTP & APIs      ← Shipped (SWE_HTTP_APIS_CURRICULUM.md; api-01…15)
3. Databases        ← Ch1 shipped (SWE_DATABASES_CURRICULUM.md; data-01…04); SQL refresher is shelf `sql`
4. Security
5. Caching
6. Queues & Workers
7. Pub/Sub & Events
8. Capstones
```

---

## Runtime Shapes

| Subtrack | Shape | Stack |
| --- | --- | --- |
| Git | `linux` (`dev-box`) | Bare remote via `git.forgeboard.internal` (pod IP + sshd); clone/push over SSH (no Gitea UI) |
| HTTP & APIs | `code-lab` | `CodeLabWorkspace` + `projects-lab:v0.3+` (FastAPI/uvicorn) + `zuban-lsp:v0.2+`; Progress / Logs / Test cases |
| Databases | `code-lab` | `projects-lab:v0.2+` (Postgres + psycopg2); SQL migrations + repo; Mongo/KV/search later |
| Security | `linux` (`dev-box`) | Mock OIDC + protected APIs |
| Caching | `linux` (`dev-box`) | Redis + scorecard read path |
| Queues & Workers | `linux` (`dev-box`) | Queue + workers + MinIO + fake push provider |
| Pub/Sub & Events | `linux` (`dev-box`) | NATS JetStream or Redis Streams |
| Capstones | `linux` (`dev-box`) | Full 22 Yards stack |

---

## What This Track Is Not

- Not infrastructure (that's DevOps)
- Not cluster operations (that's Platforms)
- Not data pipelines (that's Data Engineer)
- Not protocol design (that's Distributed Systems)

**This is the application layer** — the services that run on all that infrastructure.
