# Software Engineering Curriculum
## Building 22 Yards: from one endpoint to a live cricket platform

**Theme.** Backend engineering taught as system building. Every subtrack adds one component to the same running product, and each lab is a real problem that component solves (or causes). Learners do not drill SQL syntax or Redis commands in isolation; they learn *why a system needs a database, a cache, a queue or a topic, where it sits in the request path, and what breaks when it's wired wrong*.

**Audience.** Students and early-career developers. The story must need no explaining, which is why it's cricket and not a project tracker.

**Replaces.** Subtracks 2–7 of the current plan in `backend/challenges/software-engineering/TRACK.md`. The existing `db-01`…`db-18` query labs are **not reused**. The Git subtrack still uses the Forgeboard story and will be re-skinned to 22 Yards later.

---

## The story

**22 Yards** is a cricket scoring and live-score platform, Cricbuzz plus CricHeroes:

- **Leagues score their own matches.** Corporate leagues, college tournaments and weekend clubs sign up, create teams and fixtures, and a volunteer **scorer** records every ball from a phone at the ground, often on bad mobile data.
- **Fans follow live.** Anyone can open a match and see the score, the scorecard and ball-by-ball commentary update in real time. 22 Yards also shows big international matches from a licensed data feed, so on India vs Pakistan night millions of fans hit the same page.
- **Partners consume the data.** Fantasy apps and local news sites get live updates through an API and webhooks.

Each **league is a tenant**: its private squads, unpublished fixtures and school-league matches must never leak to another league or the public.

**Cast.** You join **Yards Core**, the engineering team at 22 Yards that owns match, scoring, and scorecard services.

| Who | Role in labs |
| --- | --- |
| **Yards Core** | Your eng team at 22 Yards (not a cricket team). |
| **Jordan** | Tech lead. Hands you the ticket, sets constraints. |
| **Priya** | Senior engineer. Owns the service you're touching, leaves notes. |
| **Meena** | Volunteer scorer at a weekend league. Reports what broke on the ground. |
| **Ravi** | League organiser. The paying customer; reports what his league sees. |
| **FantasyXI** | Partner fantasy app. Pays out on 22 Yards data, so wrong data costs real money. |

### Cricket for this track (all you need)

Labs use only these rules. No DLS, no free hits, no super overs.

| Term | Meaning |
| --- | --- |
| **Match** | Two teams of 11. Each bats once in a T20 (one **innings** each). |
| **Over** | 6 legal balls bowled by one bowler. Ball `14.3` = 3rd ball of the 15th over. |
| **Runs** | 0–6 per ball. A **four** or **six** is a boundary. |
| **Wicket** | A batter is out. 10 wickets ends the innings. |
| **Extras** | **Wide** and **no-ball**: 1 run to the batting team, and the ball doesn't count, so it's bowled again. |
| **Score** | Written `142/3 (14.3)`: 142 runs, 3 wickets, after 14.3 overs. |
| **Scorecard** | Per-batter runs and per-bowler figures, all derived from the balls. |
| **Playing XI** | The 11 players picked from a team's squad for one match. |

The key idea the whole track leans on: **the ball-by-ball log is the truth, and everything else (score, scorecard, stats, commentary feed, search) is derived from it.**

### Services

| Service | Does | Becomes the stage for |
| --- | --- | --- |
| `match-service` | Leagues, teams, players, squads, fixtures | REST API, relational schema, AuthN/AuthZ |
| `scoring-service` | Scorer app's write path: one row per ball | Idempotency, transactions, concurrency, outbox |
| `scorecard-service` | Fan read path: live score and scorecard | Caching, WebSockets/SSE, gRPC client |
| `commentary-service` | Ball-by-ball commentary and match timeline | Document store |
| `stats-service` | Player career stats, leaderboards | Key-value counters, background jobs, consumers |
| `search` | Find players, teams, tournaments | Search engine as a derived store |
| `notify-service` | Wicket, milestone and match-start alerts | Queues, retries, idempotent consumers |
| `partner-feed` | Webhooks and API for fantasy apps and news sites | Webhook signing, delivery, rate limits |

---

## The map

The track follows the life of one ball, from the scorer's phone to every fan's screen.

```text
Act I    Foundation          1. Git (done)
Act II   The request path    2. HTTP & APIs → 3. Databases → 4. Security
Act III  Speed               5. Caching
Act IV   Beyond the request  6. Queues & Background Workers → 7. Pub/Sub & Events
Act V    Putting it together 8. System Design Capstones
```

```text
 scorer app ──POST /balls──▶ scoring-service ──▶ Postgres (ball log = truth)
                                   │
                                outbox
                                   ▼
                          topic: ball.bowled
          ┌──────────────┬─────────┴────┬──────────────┬──────────────┐
          ▼              ▼              ▼              ▼              ▼
   scorecard-service  commentary    stats-service  notify-service  partner-feed
   (Redis cache,      (MongoDB)     (counters,     (push alerts)   (webhooks to
    WebSocket/SSE)                   jobs)                          FantasyXI)
          ▲
 fans ────┘ GET /matches/{id}/score  ·  match-service (fixtures, squads) over gRPC
```

| # | Subtrack | Prefix | Labs | The question it answers |
| --- | --- | --- | --- | --- |
| 1 | Git | `git-` | 22 | How do we change code safely as a team? *(shipped, verified)* |
| 2 | HTTP & APIs | `api-` | 18 | How do the scorer app, fans and partners talk to us? (includes first-server foundations) |
| 3 | Databases | `db-` + `data-` | ~24 | ShowSpot on Postgres — SQL fluency, then booking-service persistence and opening-day concurrency |
| 4 | Security | `auth-` | 13 | Who is calling, and what are they allowed to touch? |
| 5 | Caching | `cache-` | 11 | How do millions of fans read one scorecard without melting the database? |
| 6 | Queues & Background Workers | `async-` | 12 | How do we do slow or unreliable work outside the request? |
| 7 | Pub/Sub & Events | `event-` | 10 | How does one ball reach five services without coupling them? |
| 8 | System Design Capstones | `sys-` | 6 | Can you design and run the whole thing? |
| | **Total** | | **114** | |

### Why this order

- **APIs first**: the scorer app and fan pages are what users touch, and every later subtrack hangs off an endpoint.
- **SQL before the app store, inside Databases**: Chapters 1–3 build query fluency on ShowSpot Postgres; Chapters 4–6 put persistence inside `booking-service`. Document/KV/search/polyglot are deferred off this shelf.
- **Security after data**: league isolation and roles are enforced *in queries*. You can't teach IDOR (insecure direct object reference) without a schema.
- **Caching after security**: the nastiest cache bug here is a private school-league scorecard cached under a key that shows it to the public, so the cache labs build on the authZ labs.
- **Queues before pub/sub**: one job → one worker (send this alert) comes before one event → many subscribers (this ball goes everywhere).
- **WebSockets twice**: a single-instance live score in APIs, then rebuilt across 3 replicas in Pub/Sub, where it needs a broadcast backplane.

---

## Concept threads (how the subtracks connect)

These ideas recur on purpose. Each time, the learner meets the same problem one layer deeper. These threads are what make it system design rather than a list of tools.

| Thread | First meet | Comes back in |
| --- | --- | --- |
| **Idempotency** (the four counted twice) | `api-07` scorer's retry records the ball twice | `async-06` "WICKET!" alert sent twice · `event-07` partner webhook redelivered |
| **Concurrent writes** | `api-08` two organisers edit one fixture | `data-12` two scorers submit the same ball · `cache-04` stale score after invalidation race |
| **Dual writes** (DB + something else) | `data-23` new player saved, search not updated | `async-07` ball saved, stats job never queued · `event-09` CDC vs outbox |
| **League isolation** | `data-02` `league_id` on every row | `auth-08` rival league's unpublished squad · `auth-09` row-level security · `cache-05` private scorecard cached publicly · `async-09` one big league starves the rest |
| **Retries & timeouts** | `api-11` slow `match-service` hangs every scorecard | `async-04` push provider flaps · `event-07` circuit breaker per partner |
| **Finite resources** | `data-10` Saturday afternoon, out of connections | `cache-10` Redis full · `async-08` more workers made it worse · `sys-03` cascade during a final |
| **Read-your-writes** | `data-14` scorer saves a ball, refresh shows it missing | `cache-04` fans see the old score · `data-22` search shows a player's old team |
| **The log is the truth** | `data-03` stored innings total drifts from the balls | `data-15` undo last ball · `event-05` rebuild stats by replaying balls |

---

## Runtime shape

One growing **22 Yards stack** per session, a `dev-box` like Git plus the stores each subtrack needs, started on demand.

| Subtrack | Added to the box |
| --- | --- |
| HTTP & APIs | `match-service`, `scoring-service`, `scorecard-service` (Python / FastAPI), gRPC toolchain, a scripted scorer-app client |
| Databases (Ch1–3) | Postgres lab database + SQL client (ShowSpot seed) |
| Databases (Ch4–6) | Postgres on `projects-lab` (code-lab); migrations + repo layer |
| Security | Mock OIDC provider (e.g. `mock-oauth2-server`) for "Log in with Google" |
| Caching | Redis |
| Queues | Redis-backed job queue or RabbitMQ, MinIO for report files, a fake push provider |
| Pub/Sub | NATS JetStream or Redis Streams (Kafka stays in the Kafka track) |

**Seed data.** A few leagues (one public corporate league, one private school league), teams, players, and a **match simulator** that replays a real-feeling T20 ball by ball at a configurable speed. Graders use it to drive live traffic.

**Grading style.** Black-box and behavioural, never "did you type this command":
- HTTP probes against the running service (status codes, headers, bodies)
- Database or store state after the simulator plays an over or a full match
- Small load runs (`hey`/`k6`) shaped like fans refreshing during a wicket
- Chaos: grader kills a worker mid-job, restarts Redis, lags a replica, replays a ball event
- Short written answers in `~/answers/` only where the lab is a design decision

**Testing.** Not a separate subtrack. Each lab ships a failing test suite the learner makes pass, and capstones require writing tests.

---

## Subtrack 2 — HTTP & APIs

**Job.** You own TravelBuddy's APIs the frontend (and later partners) call, and later the call from `travelbuddy/` to a small `reminders/` gRPC service.

**Detailed lab specs.** [`SWE_HTTP_APIS_CURRICULUM.md`](./SWE_HTTP_APIS_CURRICULUM.md) · [`SWE_HTTP_APIS_LAB_GUIDE.md`](./SWE_HTTP_APIS_LAB_GUIDE.md). Ch1: raw HTTP → listen → OpenAPI → trips → stops → honesty → Problem Details. Auth (incl. CORS `api-03`) later; Explore gRPC/GraphQL off the shelf for now.

### Chapter 1: From HTTP to REST APIs (7)

| Lab | Title | L | Situation |
| --- | --- | --- | --- |
| api-00 | Talk to a Server by Hand | L0 | Curl a black-box server on `:8000`; record findings in Investigation. |
| api-f1 | Start the TravelBuddy Server | L0 | Starter quits before it listens. Bind loopback and make `GET /health` return **200** `{"ok": true}`. |
| api-f1-design-the-contract | Design the TravelBuddy API Contract | L1 | Write `travelbuddy/openapi.yaml` (OpenAPI 3.1) before implementing routes. |
| api-f2 | Build the Trips API | L1 | Implement trips from the OpenAPI contract — small tree (`main.py`, `db.py`, `trips.py`). |
| api-f3 | Add Stops and Profile | L1 | Implement stops + profile from the same contract; trips already work. |
| api-01 | Find Why Saved Stops Disappear | L1 | Investigation + fixes: false Save, missing `Location`, **415**, off-contract path. |
| api-04 | Give Every Error a Consistent Shape | L1 | Problem Details on every error (application + framework). |

### Chapter 2: Local Chaos While Developing (5)

| Lab | Title | L | Situation |
| --- | --- | --- | --- |
| api-06 | Fix the Trip Timeline | L2 | Offset paging duplicates/skips while a seed importer inserts stops. Cursors, filters, limit cap. |
| api-07 | Stop Flaky Retries From Doubling Stops | L2 | Retries double creates, undo a toggle, crash a second delete. Idempotency + safe/idempotent methods. |
| api-05 | Slow Down the Hammering Client | L1 | Rate-limit stop create with **429** + `Retry-After` (pack planned). |
| api-08 | Two Tabs Editing One Trip | L2 | Lost updates and wasteful polling. ETag + `If-Match` / `If-None-Match`. |
| api-09 | Ship v2 Without Breaking Old Tabs | L2 | Free-text `when` → typed `date_at`. Path versioning + deprecation; Chapter 2 checkpoint. |

### Chapter 3: Live Tabs Without Refresh (2)

| Lab | Title | L | Situation |
| --- | --- | --- | --- |
| api-13 | Update the Other Tab Without Refresh | L1 | Other tab stale until refresh. Push stop changes over SSE. |
| api-14 | Resume the Stream After a Drop | L2 | Connection drops; catch up with Last-Event-ID, heartbeats, no full replay. |

### Chapter 4: Who Is Asking (5 — packs planned)

| Lab | Title | L | Situation |
| --- | --- | --- | --- |
| api-16 | Log In to TravelBuddy | L1 | Login / logout; protect trips, stops, profile (pack planned). |
| api-03 | Let the Browser Send Credentials | L2 | Credentialed CORS after login (pack rewritten; shelf placeholder). |
| api-17 | Only Owners Change Their Trips | L2 | Ownership on every route and side channel (pack planned). |
| api-19 | Stop Cross-Site Requests From Riding the Session | L2 | Cookie flags + CSRF (pack planned). |
| api-18 | Sign In Across the Stream and Retries | L2 | Authenticate SSE / resume / polls (pack planned). |

### Chapter 5: Friend App Checklist (1)

| Lab | Title | L | Situation |
| --- | --- | --- | --- |
| api-15 | Capstone: Pass the Friend App Checklist | L2 | Friend mobile client checklist fails on status, paging, idempotency, versioning, SSE. Fix until green. |

Explore gRPC/GraphQL (`api-10`…`api-12`) stays off the shelf.


---

## Subtrack 3 — Databases

**Lab guide.** [`SWE_DATABASES_LAB_GUIDE.md`](./SWE_DATABASES_LAB_GUIDE.md) — ShowSpot problem statements + learning intentions.  
**Design specs.** [`SWE_DATABASES_CURRICULUM.md`](./SWE_DATABASES_CURRICULUM.md) — planted setup, grading, runtime.

**Job.** Speak SQL fluently against ShowSpot’s booking database on **Postgres**, then put persistence inside `booking-service` — API-to-SQL, migrations, access patterns, and concurrency on opening day.

**Shape.** Six chapters on one **Databases** panel. **Postgres only** (no SQLite). Ch1–3 SQL fluency; Ch4–6 `booking-service`. Document / KV / search / polyglot deferred.

### Part A — SQL fluency (ShowSpot / Postgres client)

| Ch | Theme | Labs |
| --- | --- | --- |
| 1 | Your First Week With the Data | `db-01`…`db-04` — read, join, orphans, daily revenue |
| 2 | Reports the Team Runs On | `db-05`…`db-10` — GROUP BY, HAVING, subquery, windows, CTE, careful DML |
| 3 | Your First Writes | `db-11`…`db-15` — transactions, indexes, EXPLAIN, N+1, add a column |

### Part B — Database in the app (Postgres / `booking-service`)

| Ch | Theme | Labs |
| --- | --- | --- |
| 4 | The Booking Service Is Yours | Trace API→DB · apply schema · reject bad bookings · seats sold in step (`data-01`…`04`) |
| 5 | Getting Ready for the Big Release | Safe migration · backfill · hot indexes · connection pool (`data-05`…`08`) |
| 6 | Opening Day | Same-seat race · charge once · hold expiry · cancel under load (`data-09`…`12`) |

---

## Subtrack 4 — Security (AuthN & AuthZ)

**Job.** Know who's calling (organiser, scorer, fan, partner), and enforce what they can see and change.

### Chapter 1: Authentication (6)

| Lab | Title | L | Situation |
| --- | --- | --- | --- |
| auth-01 | Passwords Stored Wrong | L1 | Organiser accounts use legacy SHA-256 hashes. Move to argon2/bcrypt, rehash on next login. |
| auth-02 | Sessions and Cookies Done Right | L1 | A malicious page can abandon Ravi's match from his logged-in browser. `HttpOnly`, `Secure`, `SameSite`, CSRF token. |
| auth-03 | Validate the Scorer's JWT | L2 | `scoring-service` accepts expired and wrong-audience tokens (and `alg: none`). Fix verification. |
| auth-04 | Lost Phone at the Ground | L2 | A scorer's phone is stolen; its refresh token works forever. Rotation, reuse detection, log out everywhere. |
| auth-05 | Log In With Google | L2 | OIDC with a mock provider: state, nonce, PKCE, linking to an existing account. |
| auth-06 | API Tokens for Partners | L1 | FantasyXI logs in with an organiser's password. Scoped, hashed, prefixed, revocable tokens. |

### Chapter 2: Authorization (4)

| Lab | Title | L | Situation |
| --- | --- | --- | --- |
| auth-07 | League Roles | L1 | Fans can edit scores. RBAC: owner / organiser / scorer / fan. |
| auth-08 | Change the ID, See a Rival's Squad | L2 | `GET /squads/{id}` ignores league, so a rival sees an unpublished squad. Fix IDOR across every route. |
| auth-09 | Defense in Depth: Row-Level Security | L2 | A new endpoint forgot the league filter again. Postgres RLS as a backstop. |
| auth-10 | Assigned Scorers and Private Leagues | L2 | A scorer may only score matches they're assigned to; school leagues are hidden from the public, and list endpoints must filter too. |

### Chapter 3: Trust between systems (3)

| Lab | Title | L | Situation |
| --- | --- | --- | --- |
| auth-11 | The Fake Wicket | L1 | Someone forged a "wicket" webhook and FantasyXI paid out. HMAC signature + timestamp against replay. |
| auth-12 | Service-to-Service Identity | L2 | Anything on the network can call `scoring-service` internals. Signed service tokens or mTLS. |
| auth-13 | Capstone: Pre-Season Security Review | L2 | Five planted flaws across authN, authZ, tokens and webhooks. Find and fix. |

---

## Subtrack 5 — Caching

**Job.** Serve the live scorecard to millions of fans fast, without showing an old score or someone else's private match.

### Chapter 1: Where caches live (2)

| Lab | Title | L | Situation |
| --- | --- | --- | --- |
| cache-01 | Finished Matches Never Change | L1 | Old scorecards hit the API every view. `Cache-Control`, ETag, 304: long for finished matches, short for live ones. |
| cache-02 | Three Replicas, Three Scores | L1 | In-process caches show different fans different scores. Move to shared Redis. |

### Chapter 2: Patterns and their bugs (5)

| Lab | Title | L | Situation |
| --- | --- | --- | --- |
| cache-03 | Cache-Aside for the Live Scorecard | L1 | Scorecard p95 is 800ms. Cache-aside with TTL; measure hit rate. |
| cache-04 | The Six That Vanished | L2 | Fans see the score from before the last ball. Invalidate on write; fix the delete-then-read race. |
| cache-05 | The School Match Went Public | L2 | Cache key missing league and visibility shows a private scorecard to everyone. Key design that includes identity. |
| cache-06 | Stampede at the Wicket | L2 | A wicket falls, everyone refreshes, the key expires, the DB melts. Single-flight lock, jittered TTL, early refresh. |
| cache-07 | Fans Watching Counter | L2 | Live "watching now" counts: write-through vs write-behind, durability vs speed. Defend your pick. |

### Chapter 3: Redis beyond caching (4)

| Lab | Title | L | Situation |
| --- | --- | --- | --- |
| cache-08 | Move Sessions to Redis | L1 | Sessions from `auth-02` must survive deploys and scale out. |
| cache-09 | Rate Limit FantasyXI | L2 | A partner polls at 500 requests/second. Token bucket per API token, 429 + `Retry-After`. |
| cache-10 | When Redis Is Full or Gone | L2 | Eviction policy, memory limits, and degrade gracefully when the cache is down. |
| cache-11 | Capstone: Scorecard Under 50 ms | L2 | 2,000 rps of fans while the simulator bowls a ball every 20s. Fast *and* correct; grader checks both. |

---

## Subtrack 6 — Queues & Background Workers

**Job.** Move slow and unreliable work (season reports, stats rollups, push alerts) out of the request, reliably.

### Chapter 1: Why async (3)

| Lab | Title | L | Situation |
| --- | --- | --- | --- |
| async-01 | The Season Report That Times Out | L1 | Ravi's season PDF takes 90s; the gateway cuts at 30s. Enqueue, return 202 + status URL. |
| async-02 | Worker Died Mid-Report | L1 | Grader kills the worker. Ack after success so work is redelivered. |
| async-03 | Progress and Downloads | L1 | Progress updates, result file in object storage, presigned download link. |

### Chapter 2: Failure is normal (4)

| Lab | Title | L | Situation |
| --- | --- | --- | --- |
| async-04 | Push Provider Flaps | L2 | Match-start alerts fail; retries synchronise into a storm. Backoff + jitter, transient vs permanent errors. |
| async-05 | Poison Ball | L2 | One corrupt ball event blocks the stats queue forever. Max attempts, DLQ, safe replay. |
| async-06 | "WICKET!" Twice | L2 | At-least-once delivery sends every alert twice. Make the consumer idempotent. |
| async-07 | Ball Saved, Stats Never Updated | L2 | The dual write from `data-23`, fixed properly: transactional outbox + relay. |

### Chapter 3: Throughput and scheduling (5)

| Lab | Title | L | Situation |
| --- | --- | --- | --- |
| async-08 | More Workers Made It Worse | L2 | Scaling stats workers exhausts the DB pool (`data-10` again). Concurrency limits, prefetch, backpressure. |
| async-09 | One League Starves Everyone | L2 | A 400-match corporate league recompute blocks small leagues' reports. Per-league fairness / priority queues. |
| async-10 | Nightly Rollup Runs Once | L2 | Three replicas, one cron for career stats. Distributed lock with TTL, safe re-run. |
| async-11 | Deploys Drop Jobs | L2 | SIGTERM kills in-flight work. Graceful shutdown, visibility timeouts. |
| async-12 | Capstone: Match-Start Reminders | L2 | Scan fixtures starting in 30 min → queue → push to followers, idempotent, survives a chaos run. |

---

## Subtrack 7 — Pub/Sub & Events

**Job.** One ball in `scoring-service` must reach the scorecard, commentary, stats, alerts and partners, without `scoring-service` knowing about any of them.

### Chapter 1: Fan-out (3)

| Lab | Title | L | Situation |
| --- | --- | --- | --- |
| event-01 | Alerts Are Down, So Scoring Is Down | L1 | `scoring-service` calls four services inline; `notify-service` is down and Meena can't save balls. Publish `ball.bowled` to a topic. |
| event-02 | Every Run Counted Three Times | L1 | Three `stats-service` replicas each process every ball. Consumer groups. |
| event-03 | Design the `ball.bowled` Event | L1 | Thin vs fat events, envelope (id, type, version, occurred_at, league, match, innings, over.ball). |

### Chapter 2: Delivery guarantees (3)

| Lab | Title | L | Situation |
| --- | --- | --- | --- |
| event-04 | 14.3 Before 14.2 | L2 | Out-of-order balls corrupt the score. Per-match ordering key / sequence check. |
| event-05 | Stats Was Down for an Hour | L2 | Durable subscription, catch up, rebuild stats by replaying the ball log. |
| event-06 | Add Extras, Keep the Consumers | L2 | `ball.bowled` gains `extras_type` with old and new consumers live. Schema evolution. |

### Chapter 3: Events leaving the building (4)

| Lab | Title | L | Situation |
| --- | --- | --- | --- |
| event-07 | Partner Webhooks That Don't Give Up | L2 | `partner-feed`: signed (`auth-11`), retried, circuit breaker per partner, delivery log. |
| event-08 | Live Score on Three Replicas | L2 | `api-13` breaks once scaled; fans on other replicas miss balls. Pub/sub backplane for WebSockets. |
| event-09 | Outbox or CDC? | L2 | Feed player search from the DB log vs the outbox; implement one, justify in `~/answers/`. |
| event-10 | Capstone: Rain Stops Play | L2 | Abandon a match across every service: reverse stats, notify fans and partners, cancel reminders, compensate if a step fails. |

---

## Subtrack 8 — System Design Capstones

**Job.** No hints about which component is the answer. Read a brief, design, build or fix.

| Lab | Title | L | Situation |
| --- | --- | --- | --- |
| sys-01 | Build Player Milestones End to End | L2 | Detect a 50 or 100, alert followers, badge the profile, live banner. API + schema + authZ + event + worker + realtime. |
| sys-02 | India vs Pakistan Night | L2 | 20× traffic. The load test reveals the bottleneck; fix the right layer, not every layer. |
| sys-03 | The Cascade in the Final | L2 | Redis restarts mid-final → DB pool exhausted → queue backlog → partner webhooks late → FantasyXI payouts late. Triage and harden. |
| sys-04 | Noisy Neighbour | L2 | One huge corporate league on a Saturday degrades everyone across API, cache and queue. Isolate fairly. |
| sys-05 | Design Doc: Predict the Over | L2 | Fans predict the next over's runs before it starts; leaderboard after. Graded on stores, cut-off timing, write spikes, failure modes. |
| sys-06 | Final: Ship Predict the Over | L2 | Implement `sys-05`'s design; graded on behaviour, load and chaos. |

---

## Out of scope (owned by other tracks)

- Container and host operations → DevOps (Docker, Linux)
- Cluster operations → Platforms (Kubernetes)
- Kafka internals, partitions, brokers → Kafka track (Pub/Sub here is application-level)
- Consensus, replication protocols → Distributed Systems
- Batch pipelines → Data Engineering

## Locked for HTTP & APIs (and default for later code labs)

- **Realtime:** SSE. **Store (pre-Databases):** SQLite. **Versioning:** path `/v1`, `/v2`.
- **Learner UX:** Spark DE–shaped coding workspace — editor on open; **Run** / **Submit**; results drawer with **Progress** (incl. waiting for resources) · **Logs** · **Test cases**. Shelf panels stay under Software Engineer (`http-apis`, etc.); runtime is not the Git linux-terminal box.
- **Languages:** multi-language starters per lab (exact set can change; do not hardcode in shelf copy).
- Specs: [`SWE_HTTP_APIS_CURRICULUM.md`](./SWE_HTTP_APIS_CURRICULUM.md).

## Open questions

1. **Pub/Sub broker.** NATS JetStream vs Redis Streams.
2. **Observability.** Short chapter before capstones, or fold into Caching?
3. **Existing `db-*` labs.** `db-01`…`db-15` live under **Databases** Chapters 1–3 on ShowSpot seed (`~/showspot.db`). `db-16`…`db-19` off shelf. Optional later: move Part A Submit fully onto Postgres code-lab; merge `data-01`+`data-02`.
4. **Name.** Trademark / domain / handle check on "22 Yards".
5. **Git re-skin.** Still Forgeboard; re-skin to 22 Yards later.
