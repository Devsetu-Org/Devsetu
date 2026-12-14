# Software Engineering — Subtrack 3: Databases
## ShowSpot lab design specs

**Parent map.** [`SWE_CURRICULUM.md`](./SWE_CURRICULUM.md)  
**Lab guide (problem statements + learning intentions).** [`SWE_DATABASES_LAB_GUIDE.md`](./SWE_DATABASES_LAB_GUIDE.md)  
**Shelf order.** Software Engineer → Git → HTTP & APIs → **Databases** → … (numbered path).  
**No separate SQL panel.** Query fluency is Chapters 1–3 of Databases.

**Story.** **ShowSpot** — a small ticketing startup. You join as a **backend intern** while the product is already operating. Customers book tickets through ShowSpot's application; the application writes bookings, selected seats and payment records to the database. Chapters 1–3: you investigate and work with this existing data for support, ops and finance. Chapters 4–6: you join the team building the next version of `booking-service`, trace application requests into database operations, and take ownership of persistence ahead of a big opening day.

**Job.** First become fluent at understanding and working with the data that an application already produces. Then connect that knowledge to the code that creates and maintains the data — migrations, constraints, access patterns and transactions under concurrency. The learner is progressively understanding one system, not starting a separate SQL course and then an unrelated database programming course.

---

## Runtime

| Part | Chapters | Engine | Workspace |
| --- | --- | --- | --- |
| **A — SQL fluency** | 1–3 | Isolated ShowSpot lab database; learner code is a **client** that connects and runs SQL | `sandboxType: linux` + learner Postgres/psql; optional later `code-lab` SQL client. Packs and seed are ShowSpot-only. |
| **B — Database in the app** | 4–6 | **Postgres** on `projects-lab` (learner-owned) | `code-lab` + `booking-service` (Python / Go) |

Auth out of scope. Planted identity stubs. AuthN/AuthZ is Subtrack 4.

**Deferred (not on this shelf).** Document stores, key-value, search-as-derived-store, polyglot persistence.

---

## Chapter map (6)

| Ch | Theme | Labs |
| --- | --- | --- |
| 1 | Your First Week With the Data | Get Oriented in the Booking Database · Find a Customer's Cancelled Bookings at Galaxy Mall · Print the Guest List for a Private Screening · Find Payments With No Booking · Report Daily Revenue per Venue |
| 2 | Reports the Team Runs On | Count Confirmed Bookings Per Show · Flag Shows That Are Mostly Empty · Find Customers Who Spend Above Average · Track Opening-Night Sales Hour by Hour · Build the Weekly Founders Report · Fix a Wrong Price and Cancel a Show Safely |
| 3 | Your First Writes | Refund a Booking All or Nothing · Speed Up Booking Search by Phone · Find Why the Seat Map Is Slow · Load My Bookings in One Query · Add a Convenience Fee to Bookings |
| 4 | The Booking Service Is Yours | Trace a Booking From API to Database · Let the Database Reject Bad Bookings · Keep Seats Sold in Step With Bookings |
| 5 | Getting Ready for the Big Release | Move Seat Categories Without Downtime · Backfill Booking Codes Without Blocking Sales · Index the Queries Opening Day Will Hit · Stop Requests Hanging When Bookings Open |
| 6 | Opening Day | Stop Two People Booking the Same Seat · Charge Each Booking Only Once · Handle a Seat Hold That Expires Mid-Payment · Cancel a Booking While Sales Continue |

---

## World — ShowSpot

**Product.** ShowSpot sells seats for ~20 cinemas and event venues across a few cities. One live database, about a year of data.

**You.** Backend intern. ShowSpot is already serving customers. Its application handles ticket searches and bookings, and its booking service persists customer, booking, seat and payment information. You join after the system has been running for about a year. During Chapters 1–3, support, ops and finance give you real questions about the data the application has accumulated. In Chapter 4, you move closer to the application itself and help implement the next version of its booking service.

**How data gets here.** A customer selects a show and seats in the ShowSpot application. The frontend sends an HTTP request to the backend. The booking service validates the request, performs the required database operations and commits the result. A successful booking may create or update related records in `bookings`, `booking_seats` and `payments`. The database is therefore not a manually populated collection of unrelated tables: it is the persistent record of activity flowing through the application. The learner does not need to implement this flow in Chapter 1; they first need enough context to understand where the existing records came from.

**Shared schema (Part A).** Same pre-agreed ShowSpot tables every lab. The schema is provided on the Schema tab and remains the established business model throughout Chapters 1–3. Later labs may add columns or indexes, but they do not ask learners to redesign the same booking model repeatedly.

| Table | Role |
| --- | --- |
| `venues` | `id`, `name`, `city` (city is plain text on the venue — no separate cities table) |
| `seats` | `id`, `venue_id`, `row_label`, `seat_number`, `category` (`standard` / `recliner` / `vip`) |
| `movies` | `id`, `title`, `runtime_min` |
| `shows` | `id`, `venue_id`, `movie_id`, `starts_at`, `base_price_cents`, `status` (`scheduled` / `cancelled`) |
| `customers` | `id`, `name`, `phone`, `email` |
| `bookings` | `id`, `show_id`, `customer_id`, `status` (`confirmed` / `cancelled` / `refunded`), `total_cents`, `created_at` |
| `booking_seats` | `booking_id`, `seat_id` (unique on `(show implied via booking)` — uniqueness of seat per show enforced via app + unique seat+show index in later labs) |
| `payments` | `id`, `booking_id` (nullable — orphans exist), `amount_cents`, `status` (`captured` / `failed` / `refunded`), `created_at` |
| `refunds` | `id`, `booking_id`, `payment_id`, `amount_cents`, `created_at` |

**Why this shape.** Nine tables, short join paths. City lives on `venues`; seats and shows hang directly off venues. One price column on `shows` (`base_price_cents`) — no per-category price table for Part A.

**Money.** All amounts are integer **cents**. Never floats.

**Mess planted on purpose.** Payments with `booking_id` NULL; bookings with no payment; customers who never booked; seats never sold; shows under 20% full; one show with a wrong `base_price_cents`; a cancelled show that still has confirmed bookings.

**Pack description shape** (same as HTTP):

```text
**SITUATION:**

<where you are as ShowSpot intern + what support/ops/finance need>
<define each new SQL term the lab needs, in plain words>
<what is planted / which tables matter>

**YOUR TASK:**

1. …
2. …
```

Titles: imperative verb + what changes at ShowSpot. No SQL keyword titles, questions, or puns.

### The ShowSpot data lifecycle

Use this short orientation at the beginning of Chapter 1. It is context, not a coding exercise. The goal is to answer the learner's natural question — where did these rows come from? — without asking them to build an application before they know how to work with its data.

```text
Customer selects a show and seats
            |
            v
      ShowSpot frontend
            |
        HTTP request
            |
            v
       booking-service
            |
    validate + transaction
            |
            v
          Postgres
   bookings / booking_seats
        / payments
```

A booking is the result of an application workflow. The application writes related records; support, ops and finance later inspect those records to answer questions and resolve issues. Chapter 4 will return to this same flow and ask the learner to implement it.

### Learning progression

| Stage | Learner's responsibility | What they learn |
| --- | --- | --- |
| Chapter 1 | Investigate existing records | Understand the schema, retrieve rows, filter and join related data |
| Chapter 2 | Answer increasingly complex business questions | Aggregate, compare, analyse trends and produce reports |
| Chapter 3 | Make controlled database changes | Write safely, use transactions, understand query plans and make small schema changes |
| Chapter 4 | Implement the application's persistence path | Trace an API request into SQL and make application code create consistent records |
| Chapter 5 | Evolve the running service | Change schema and data safely while the application remains in use |
| Chapter 6 | Protect data under real traffic | Handle concurrency, retries, payment outcomes and competing operations |

The transition is deliberate: learners first understand the data, then understand the code that produces and maintains it.

---

## Part A — SQL fluency (Chapters 1–3)

**Target shape.** Code-lab client against an isolated Postgres database (connect → execute → assert rows). Not `~/answers/` file drops for the long term. Chapters 1–3 use the same Postgres engine as the application chapters, while keeping the learner's role focused on SQL rather than application implementation.

**Schema requirement.** All Part A packs use the ShowSpot schema only. No second product story or orders-schema seed on this shelf.

---

## Chapter 1 — Your First Week With the Data

**Shelf blurb.** You join ShowSpot as a backend intern while its booking application is already serving customers. Every booking request handled by the application leaves records in the database. During your first week, support, ops and finance ask you to investigate that existing data. Start by looking around with single-table reads, then learn how the tables relate, join records, find orphans and roll up revenue. The pre-agreed schema lives on the **Schema** tab.

### Lab db-00
**Difficulty:** L0  
**Title:** Get Oriented in the Booking Database  
**Pack id:** `db-00-orient-in-the-booking-data`  
**Focus:** Investigative orientation — tables, basic SELECT / WHERE, primary vs foreign keys, Investigation form. No joins. No SQL answer file.

#### SITUATION
Day one at ShowSpot. You are in a **training** Postgres database for new joinees (not live production), backfilled with booking history. Open it, see what tables exist, notice how ids link tables (PK / FK), and practice reading rows one table at a time.

#### PLANTED SETUP
- Full ShowSpot schema (same seed as later Chapter 1 labs).
- Fixed Investigation anchors: 3 venues, Forum Screens in Hyderabad, Ria Mehta on `9876543210`, 3 cancelled bookings, Neon Express runtime 128. Extra training volume (movies, seats, customers, shows, confirmed bookings) is seeded on top.
- Keys checklist: `bookings` PK = `id`; `bookings.show_id` → `shows`; `seats.venue_id` → `venues`.

#### TASKS
1. Explore with `\dt` / `\d` and simple `SELECT` / `COUNT` / `WHERE`.
2. Fill Investigation: venue count, Hyderabad venue, customer for phone `9876543210`, cancelled count, **Keys** (bookings PK, `show_id` target, `venue_id` target), Neon Express `runtime_min`.
3. Read-only. No SQL tab / `query.sql` for this lab.

#### GRADING
- Investigation fields match seeded scalars plus the three key answers.

---

### Lab db-01
**Difficulty:** L0  
**Title:** Find a Customer's Cancelled Bookings at Galaxy Mall  
**Pack id:** `db-01-your-first-select` (repurpose)  
**Focus:** JOIN + WHERE — pull details from related tables

#### SITUATION
Training database (not production). Support needs every **cancelled** booking for phone `9876543210` at **Galaxy Mall Cinema** over last weekend (**28–29 Nov 2026**): booking id, movie title, show start, created_at.

Point to the **ER Diagram** for tables and columns — introduce **JOIN**. Read-only; SQL tab.

#### PLANTED SETUP
- Full ShowSpot schema. Fixed filters match the task values below.
- Tables: `customers`, `bookings`, `shows`, `movies`, `venues`.

#### TASKS
1. Match every filter:

| Filter | Value |
| --- | --- |
| Customer phone | `9876543210` |
| Venue | `Galaxy Mall Cinema` |
| Booking status | `cancelled` |
| `created_at` | `>= 2026-11-28 00:00:00` and `< 2026-11-30 00:00:00` |

2. Join related tables (ER Diagram) so those details appear.
3. Columns: `booking_id`, `movie_title`, `starts_at`, `created_at` — order by `created_at`, then `booking_id`.

#### GRADING
- Exact columns and row set; no writes.
- Query must join.

---

### Lab db-02
**Difficulty:** L0  
**Title:** Print the Guest List for a Private Screening  
**Pack id:** `db-02-where-with-multiple-conditions` (repurpose)  
**Focus:** INNER JOIN — bookings → customers → booking_seats → seats

#### SITUATION
Training database. Private premium screening (not public). Security needs a guest checklist for `show_galaxy_fri_1930`: confirmed seats with customer name. One booking can hold several seats via `booking_seats`. Read-only; SQL tab.

#### PLANTED SETUP
- Confirmed and cancelled bookings for that show; only confirmed on the list.
- Multi-seat bookings → one row per seat.

#### TASKS
1. Door list for `show_galaxy_fri_1930`: `customer_name`, `row_label`, `seat_number`, `booking_id`.
2. Confirmed only. Order by row, seat number, booking id.

#### GRADING
- Exact confirmed seat set and sort order.

---

### Lab db-03
**Difficulty:** L1  
**Title:** Find Payments With No Booking  
**Pack id:** `db-03-join-orders-to-customers` (repurpose)  
**Focus:** LEFT JOIN; orphan rows; NULL

#### SITUATION
Training database. Finance needs captured payments with no booking; ops needs Galaxy Mall seats never booked. Introduce **NULL** / `IS NULL` and **LEFT JOIN**. Two SQL files.

#### PLANTED SETUP
- Orphan payments; never-sold seats at Galaxy Mall Cinema.

#### TASKS
1. `query.sql` — captured payments with no booking: `payment_id`, `amount_cents`, `created_at`.
2. `query_b.sql` — never-sold seats at Galaxy Mall: `seat_id`, `venue_name`, `row_label`, `seat_number`.

#### GRADING
- Both orphan sets exact. INNER JOIN solutions fail.

---

### Lab db-04
**Difficulty:** L1  
**Title:** Report Daily Revenue per Venue  
**Pack id:** `db-04-left-join-find-orphan-records` (repurpose)  
**Focus:** Aggregations — COUNT, SUM, GROUP BY day + venue

#### SITUATION
Training database. Finance wants **daily revenue per venue** for **24–30 Nov 2026**: confirmed booking count and sum of `total_cents`. Venue via bookings → shows → venues. Introduce **GROUP BY**, **COUNT**, **SUM**. Read-only; SQL tab.

#### PLANTED SETUP
- Mix of confirmed / cancelled / refunded; only confirmed count.
- Window: `[2026-11-24, 2026-12-01)`.

#### TASKS
1. Per venue and day: `venue_name`, `day`, `booking_count`, `revenue_cents`.
2. Order by day, then venue name.

#### GRADING
- Totals match confirmed bookings only; fixed columns and sort.

---

## Chapter 2 — Reports the Team Runs On

**Shelf blurb.** The same database; harder questions. Count per group, filter groups with HAVING, nest queries, window over time, write a readable multi-step report, and make careful writes.

### Lab db-05
**Difficulty:** L1  
**Title:** Count Confirmed Bookings Per Show  
**Pack id:** `db-05-count-bookings-per-show`  
**Focus:** GROUP BY + COUNT

#### SITUATION
Training database (same as Ch1). Ops wants a simple tally: confirmed bookings per scheduled show, including zeros. Story + concrete task; no glossary dump in the brief.

#### PLANTED SETUP
- Mix of scheduled shows with different confirmed booking counts; cancelled/refunded bookings exist and must not count.

#### TASKS
1. List scheduled shows: `show_id`, `movie_title`, `starts_at`, `booking_count`.
2. Order by booking_count ascending, then show id.

#### GRADING
- Confirmed bookings only; scheduled shows only; zeros included via outer join (or equivalent).

---

### Lab db-06
**Difficulty:** L1  
**Title:** Flag Shows That Are Mostly Empty  
**Pack id:** `db-06-aggregations-daily-revenue` (repurpose)  
**Focus:** GROUP BY + HAVING

#### SITUATION
Training database (same as Ch1). Ops wants scheduled shows that are mostly empty — confirmed occupancy under 20%. Story + concrete task; no glossary dump in the brief.

#### PLANTED SETUP
- Screen seat counts vary. Some shows are full; some are nearly empty.
- Occupancy threshold fixed at 0.20.

#### TASKS
1. List scheduled shows under 20% occupancy: `show_id`, `movie_title`, `starts_at`, `seats_sold`, `seat_capacity`, `occupancy`.
2. Order by occupancy ascending, then show id.

#### GRADING
- Occupancy = confirmed distinct seats / screen seat count.
- HAVING (or equivalent) required; filtering before aggregate incorrectly fails.

---

### Lab db-07
**Difficulty:** L1  
**Title:** Find Customers Who Spend Above Average  
**Pack id:** `db-07-group-by-and-having` (repurpose)  
**Focus:** Subquery

#### SITUATION
Training database. Growth wants a VIP list: confirmed lifetime spend above the average among customers who booked. Story + concrete task.

#### PLANTED SETUP
- Customers with zero confirmed bookings are out of the average and out of the result.

#### TASKS
1. List those customers: `customer_id`, `name`, `lifetime_cents`.
2. Order by lifetime spend descending, then customer id.

#### GRADING
- Average denominator and result set exclude never-booked customers.
- Hard-coded average fails when seed changes.

---

### Lab db-08
**Difficulty:** L2  
**Title:** Track Opening-Night Sales Hour by Hour  
**Pack id:** `db-08-subquery-orders-above-average` (repurpose)  
**Focus:** Window function — running total

#### SITUATION
Training database. Neon Express opening night **2026-11-28** — running confirmed sales through the evening. Story + concrete task (matches grader; no second city-rank ask).

#### PLANTED SETUP
- Movie `movie_neon`; calendar night 2026-11-28.

#### TASKS
1. Running sales: `created_at`, `booking_id`, `running_count` for confirmed Neon Express bookings that night.
2. Order by `created_at`, then `booking_id`.

#### GRADING
- Running count never decreases; order stable.

---

### Lab db-09
**Difficulty:** L2  
**Title:** Build the Weekly Founders Report  
**Pack id:** `db-09-window-functions-running-total` (repurpose)  
**Focus:** CTE — readable multi-step SQL

#### SITUATION
Training database. Same week as Ch1 daily revenue (**24–30 Nov 2026**): founders want per-venue confirmed revenue and refund rate. Prefer `WITH` for readable steps.

#### PLANTED SETUP
- Week window fixed to 24–30 Nov 2026.
- Refund rate = refunded / (confirmed + refunded) in that window.

#### TASKS
1. One row per venue: `venue_name`, `revenue_cents`, `refund_rate`.
2. Prefer at least one CTE. Order by revenue descending, then venue name.

#### GRADING
- Numbers match the planted week; CTE mention soft-checked.

---

### Lab db-10
**Difficulty:** L1  
**Title:** Fix a Wrong Price and Cancel a Show Safely  
**Pack id:** `db-10-cte-readable-complex-query` (repurpose)  
**Focus:** INSERT / UPDATE / DELETE with precise WHERE

#### SITUATION
Training database. Fix private-screening show `show_galaxy_fri_1930` price to `52000`; cancel quiet show `show_galaxy_wed_1100` and its confirmed bookings so guest lists / revenue stay honest. Tight WHERE only.

#### PLANTED SETUP
- Wrong `base_price_cents` planted on `show_galaxy_fri_1930`; other shows correct.
- Cancel target: `show_galaxy_wed_1100`.

#### TASKS
1. Correct `base_price_cents` for that show only (`writes.sql`).
2. Cancel that midweek show and its confirmed bookings.
3. Leave all other rows unchanged.

#### GRADING
- Before/after snapshots: only the intended rows change.
- Missing WHERE (updating every show) fails hard.

---

## Chapter 3 — Your First Writes

**Shelf blurb.** Transactions that must finish together, indexes when search crawls, reading a query plan, killing N+1, and a small schema change.

### Lab db-11
**Difficulty:** L2  
**Title:** Refund a Booking All or Nothing  
**Pack id:** `db-11-insert-update-delete-safely` (repurpose)  
**Focus:** Transactions — BEGIN / COMMIT / ROLLBACK

#### SITUATION
A customer was charged for a booking that ops cancelled at the door. Refund it **all or nothing**: insert a `refunds` row, mark the payment `refunded`, set the booking `refunded`, and remove its `booking_seats` so those seats can sell again. If any step fails, none of it should stick.

A **transaction** groups several writes so they commit together or roll back together.

#### PLANTED SETUP
- Ticket names one `booking_id` with a captured payment and seats.
- A planted failure mode (or a second task) forces a rollback path so partial refunds cannot remain.

#### TASKS
1. Apply the full refund in one transaction for the ticket's booking.
2. Prove seats are free, payment and booking show `refunded`, and a refund row exists.
3. On failure mid-way, leave the database unchanged.

#### GRADING
- Happy path: all four effects present.
- Forced failure: zero partial updates.

---

### Lab db-12
**Difficulty:** L1  
**Title:** Speed Up Booking Search by Phone  
**Pack id:** `db-12-transactions-transfer-money` (repurpose)  
**Focus:** Add an index

#### SITUATION
Support's "find bookings by phone" search crawls — `customers.phone` is filtered on a large table with no index. Add an **index** so lookup by phone is fast enough for the ticket's timing budget, without changing query results.

#### PLANTED SETUP
- Large `customers` + `bookings` seed (or enough rows that a seq scan is visibly slow in EXPLAIN).
- Ticket names a phone to look up.

#### TASKS
1. Add an index that supports lookup by `customers.phone`.
2. Keep the search query's result set identical; only the plan/time changes.

#### GRADING
- Index exists on phone.
- EXPLAIN (or grader timing) no longer shows a full scan as the chosen path for that filter.

---

### Lab db-13
**Difficulty:** L2  
**Title:** Find Why the Seat Map Is Slow  
**Pack id:** `db-13-add-an-index-speed-up-search` (repurpose)  
**Focus:** EXPLAIN / query plan

#### SITUATION
The seat-map query for a show — which seats are taken — is slow on busy screens. Run **EXPLAIN** (and, where useful, **EXPLAIN ANALYZE** in the lab environment), write down what the database is doing, and fix the access path (usually a missing index on `booking_seats` / show linkage) so the plan stops scanning everything.

#### PLANTED SETUP
- Ticket names `show_id` and the slow query text (or a file `queries/seat_map.sql`).
- Answer file for the plan diagnosis (e.g. which scan type you saw before/after).

#### TASKS
1. Explain the seat-map query; record the slow step.
2. Add what the plan needs (index or rewrite) so the seat map uses a selective path.
3. Confirm results unchanged.

#### GRADING
- Diagnosis artifact present and accurate enough.
- After fix, plan no longer full-scans the large table for that show.

---

### Lab db-14
**Difficulty:** L2  
**Title:** Load My Bookings in One Query  
**Pack id:** `db-14-explain-read-the-query-plan` (repurpose)  
**Focus:** N+1 → one query (JOIN or IN)

#### SITUATION
The "My bookings" screen loads a customer's bookings, then runs **one query per booking** to fetch seats. With twenty bookings that is twenty-one round trips. Replace it with **one query** (or one round trip) that returns bookings and their seats together.

#### PLANTED SETUP
- Client script `clients/my_bookings.py` (or SQL stubs) that does the N+1 loop.
- Ticket names a `customer_id`.

#### TASKS
1. Stop the per-booking seat query loop.
2. Return the same booking + seat data in one query (JOIN) or a fixed small number of queries.
3. Keep ordering stable for the UI.

#### GRADING
- Query count under threshold (e.g. ≤ 2).
- Row payload matches the N+1 version.

---

### Lab db-15
**Difficulty:** L1  
**Title:** Add a Convenience Fee to Bookings  
**Pack id:** `db-15-n-plus-one-one-query-instead-of-fifty` (repurpose)  
**Focus:** Schema change — add a column with a default

#### SITUATION
Product adds a **convenience fee** on every booking. Add `convenience_fee_cents` to `bookings`. Old rows must get a sensible default (ticket names it, often `0`) so existing reads do not break. New bookings can store a non-zero fee.

#### PLANTED SETUP
- Live `bookings` table with many rows; app reads select `*`-style columns in a checker.
- No down-migration required in this lab (Chapter 5 covers safe expand/contract).

#### TASKS
1. Add `convenience_fee_cents` as NOT NULL with the ticket's default for existing rows.
2. Update one named new booking to a non-zero fee; leave others at the default.

#### GRADING
- Column exists; old rows = default; named row = new fee.
- Reads that expect the column succeed.

---

## Chapter 4 — The Booking Service Is Yours

**Shelf blurb.** You have spent your first weeks understanding ShowSpot's data and helping teams investigate it. Now the engineering team is rebuilding part of `booking-service`. Follow a customer request from the API into the database, implement the persistence path and make the database protect the application from invalid or inconsistent writes. The existing ShowSpot schema is the starting point; this is not a second data-modelling exercise.

| Lab (target title) | Interim pack | Focus |
| --- | --- | --- |
| Trace a Booking From API to Database | `data-01`, `data-02` (merge next) | Connect service to Postgres; trace request → handler → repository → SQL; initialize/apply migrations; persist booking and seat records; `/db/ping` as a connection check |
| Let the Database Reject Bad Bookings | `data-03-let-the-database-say-no` | UNIQUE / CHECK constraints → application maps violations to HTTP **409** |
| Keep Seats Sold in Step With Bookings | `data-04-the-score-that-drifted` | Update booking/seat state and derived counter in one transaction |

#### Lab 4.1 — Trace a Booking From API to Database

**Purpose.** Make the SQL-to-application transition explicit. Learners should see how the rows they queried in Chapters 1–3 are created by a real request path.

**Starting point.** Provide a small ShowSpot API and a partially implemented `booking-service`. The learner receives:
- An HTTP endpoint for creating a booking (request shape and expected response are documented).
- A handler that validates basic request fields but has incomplete persistence logic.
- A repository/data-access layer with stubs or TODOs.
- The established ShowSpot schema and a small set of existing shows, customers and seats.
- Migration files / database bootstrap for the existing schema, so the learner does not recreate the domain model from scratch.

**Learner tasks.**
1. Trace the request through the HTTP handler and identify where application logic hands off to the repository.
2. Connect the service to Postgres and verify connectivity.
3. Implement the SQL/repository operations needed to create a booking and associate its selected seats.
4. Ensure the operation is atomic: if a required write fails, no partial booking should remain.
5. Return the expected HTTP response and verify that the resulting rows appear in `bookings` and `booking_seats`.
6. Use a read/query path to confirm the persisted booking can be retrieved in the shape expected by the API.

**Learning outcome.** The learner can explain and implement the path: customer action → HTTP request → handler → repository → SQL transaction → persisted rows. The same tables they explored in Part A now have a visible producer.

**Scope guard.** Do not ask learners to redesign customers, shows, bookings or booking seats. Those are the established ShowSpot model. The focus is implementing persistence against that model. Deeper constraint handling and consistency are covered in the following Chapter 4 labs.

### Chapter 5 — Getting Ready for the Big Release

**Shelf blurb.** Opening day is weeks away. Evolve `booking-service` while customers keep buying: change seat categories without locking the table, backfill booking codes under live inserts, index the hot paths, and stop the connection pool from hanging the API.

**Runtime.** Same as Chapter 4 — `code-lab` · Postgres · `booking-service`. Packs on shelf (`data-05`…`data-08`, numbers 667–670).

---

### Lab data-05
**Difficulty:** L1  
**Title:** Move Seat Categories Without Downtime  
**Pack id:** `data-05-move-seat-categories`  
**Focus:** Expand / migrate / contract a live schema change

#### SITUATION
Product splits and renames seat categories (`standard` / `recliner` / `vip` → a new category set). A single `ALTER` that rewrites all of `seats` locks writes during evening sales. Ship the change the production way: **expand** (additive columns or dual-write), migrate data, then **contract** (drop the old shape) — without blocking `POST /bookings`.

#### PLANTED SETUP
- `booking-service` with live booking traffic simulator during the migration window.
- Starter that attempts a locking rewrite (or empty migration files with TODOs).
- Ticket names old → new category mapping.

#### TASKS
1. Add the new category representation without removing the old one yet (expand).
2. Backfill / dual-write so reads and writes stay consistent during cutover.
3. Keep booking creates green through the migration window (grader runs creates in parallel).
4. Finish the contract step only when dual-running is safe (ticket says when).

#### GRADING
- Category mapping complete for in-scope seats.
- Concurrent booking creates succeed during expand/migrate.
- No long `ACCESS EXCLUSIVE` lock on `seats` for the whole rewrite (or ticket-defined lock budget).
- After contract, API and catalog use only the new representation.

#### LEARNING OBJECTIVES
- Live DDL is multi-step. Downtime is optional; locking the hot table is not required.

---

### Lab data-06
**Difficulty:** L2  
**Title:** Backfill Booking Codes Without Blocking Sales  
**Pack id:** `data-06-backfill-booking-codes`  
**Focus:** Batched backfill under live inserts

#### SITUATION
Every booking needs a public **booking code** (human-readable, unique). Historical rows are empty. A single `UPDATE bookings SET code = …` over millions of rows locks the table while customers are still buying. Backfill in **batches** so live inserts keep succeeding and every in-scope row ends with a unique code.

#### PLANTED SETUP
- Large `bookings` table with `code` NULL on old rows; new creates may already set a code.
- Planted writer inserting bookings during the backfill.
- Ticket names batch size / uniqueness rules (e.g. prefix + random).

#### TASKS
1. Backfill codes in bounded batches with a clear progress strategy (keyset / id ranges).
2. Do not block or fail new booking creates during the backfill.
3. End with every in-scope booking having a non-null unique code; no duplicates.

#### GRADING
- 100% of in-scope rows coded; uniqueness holds.
- Concurrent creates succeed (no lock timeout / queue storms beyond ticket budget).
- Single-shot full-table rewrite without batching fails.

#### LEARNING OBJECTIVES
- Large backfills are products of batching and concurrency awareness, not one giant statement.

---

### Lab data-07
**Difficulty:** L2  
**Title:** Index the Queries Opening Day Will Hit  
**Pack id:** `data-07-index-opening-day-queries`  
**Focus:** Hot-path indexes; prefer non-blocking builds

#### SITUATION
Load tests show opening-day queries still sequential-scan large tables: support lookup by phone, seat map for a show, and “my bookings.” Add the indexes those plans need — without a migration that locks writes for the whole index build when the ticket forbids it.

#### PLANTED SETUP
- Slow queries planted (files under `queries/` or handler paths).
- Enough rows that `EXPLAIN` shows Seq Scan before the fix.
- Ticket may require `CREATE INDEX CONCURRENTLY` (Postgres) or an equivalent non-blocking path.

#### TASKS
1. `EXPLAIN` / `EXPLAIN ANALYZE` each hot query; record the slow step.
2. Add indexes that make those plans selective.
3. Prefer non-blocking index builds where the engine and ticket require them.
4. Keep result sets identical.

#### GRADING
- Each hot query uses an index scan (or ticket-approved plan) after the fix.
- Results unchanged vs baseline.
- Blocking full-table index build fails when the ticket bans it.

#### LEARNING OBJECTIVES
- Indexes are for real query shapes. Building them can lock — plan for that on a live service.

---

### Lab data-08
**Difficulty:** L2  
**Title:** Stop Requests Hanging When Bookings Open  
**Pack id:** `data-08-stop-requests-hanging`  
**Focus:** Connection pool exhaustion / timeouts

#### SITUATION
When a popular show opens, every request holds a DB connection a little too long. The pool empties; new requests hang until something times out. Opening day looks like an outage even though Postgres is up.

#### PLANTED SETUP
- Small pool (e.g. 2–5 connections) and a slow query or missing timeout in the starter.
- Load client that opens many concurrent booking/list calls.
- Ticket names max wait / fail-fast behaviour.

#### TASKS
1. Reproduce or confirm pool wait / exhaustion under the planted load.
2. Fix pool size, checkout timeout, statement timeout, and/or query duration so requests **fail fast or succeed** — they must not hang forever.
3. Keep correct booking behaviour under the allowed concurrency.

#### GRADING
- No request exceeds the ticket’s hang budget (e.g. returns 503/504 or succeeds within N ms).
- Pool does not deadlock; Postgres stays reachable.
- Correct bookings still commit under the allowed concurrency.

#### LEARNING OBJECTIVES
- Connections are finite. Hung checkouts are a product bug; tune pool and timeouts on purpose.

---

### Chapter 6 — Opening Day

**Shelf blurb.** The doors are open. Concurrent customers, payments, holds, and cancels — keep seats and money correct when everyone hits buy at once.

**Runtime.** Same `booking-service` + Postgres. Packs on shelf (`data-09`…`data-12`, numbers 671–674). Verify harness drives concurrency (clients folder optional later).

---

### Lab data-09
**Difficulty:** L2  
**Title:** Stop Two People Booking the Same Seat  
**Pack id:** `data-09-two-people-same-seat`  
**Focus:** Concurrent seat confirm — exactly one winner

#### SITUATION
Two customers hit **Buy** on the same seat at the same moment. Without a strong uniqueness path or locking, both get a confirmation. One of them will be turned away at the door.

#### PLANTED SETUP
- Unique constraint may be missing or bypassed by a check-then-insert race.
- `clients/two_buyers.py` fires two concurrent confirms for the same show+seat.
- Crash-mid-write scenario planted (kill connection after first insert).

#### TASKS
1. Make concurrent confirms for the same show+seat produce exactly one success.
2. The loser gets a clear conflict (**409**), not a silent double book.
3. Survive a crash mid-write without leaving a half-booked seat.

#### GRADING
- Two-buyer probe: one **2xx**, one **409**; one `booking_seats` row for that seat+show.
- Partial write + crash leaves zero or consistent state (no orphan seat without booking).
- Application-only “SELECT then INSERT” without DB enforcement fails under concurrency.

#### LEARNING OBJECTIVES
- Uniqueness plus transactions beat check-then-insert under concurrency.

---

### Lab data-10
**Difficulty:** L2  
**Title:** Charge Each Booking Only Once  
**Pack id:** `data-10-charge-once`  
**Focus:** Idempotent payment capture

#### SITUATION
The payment client retries when the network flakes. Without an idempotency key (or equivalent), the same booking is charged twice. Finance and the customer both notice.

#### PLANTED SETUP
- `POST /bookings/{id}/charge` (or planted path) always inserts a payment today.
- `clients/flaky_pay.py` drops responses and retries; also fires two identical charges at once.
- Ticket names header `Idempotency-Key` (or body field).

#### TASKS
1. Require an idempotency token on capture for a booking.
2. A retry with the same token and body replays the first outcome — one charge / one payment row.
3. Same token with a different body is a conflict (**409**).
4. Missing token → **400**.

#### GRADING
- Retry storm → exactly one `payments` row for that capture; identical status + body on replay.
- Concurrent identical charges → one success + replay or **409** in progress.
- Different body + same key → **409**.

#### LEARNING OBJECTIVES
- At-least-once payment clients need idempotent charges. Stored outcome beats “check if already paid” races.

---

### Lab data-11
**Difficulty:** L2  
**Title:** Handle a Seat Hold That Expires Mid-Payment  
**Pack id:** `data-11-hold-expires-mid-payment`  
**Focus:** Time-bounded holds vs payment capture

#### SITUATION
ShowSpot lets a customer **hold** a seat for a few minutes while paying. If the hold expires before capture completes, that seat may already be sold to someone else. Completing payment on an expired hold creates an oversell.

#### PLANTED SETUP
- Hold API + `holds` table (or `bookings.status = held` with `expires_at`).
- Planted clock / short TTL (e.g. 30s in lab time).
- `clients/slow_pay.py` starts payment after expiry; another buyer may take the seat.

#### TASKS
1. Enforce hold expiry: expired holds cannot be confirmed.
2. A payment that finishes after expiry fails cleanly and charges nothing (or rolls back).
3. Another customer can book the seat after expiry.
4. A payment that finishes **before** expiry still confirms successfully.

#### GRADING
- Expired hold + late pay → no booking confirm, no captured payment (or full rollback).
- Seat available to a second buyer after expiry.
- In-time payment still succeeds.

#### LEARNING OBJECTIVES
- Time-bounded holds are part of the concurrency model. Expiry and payment must agree.

---

### Lab data-12
**Difficulty:** L2  
**Title:** Cancel a Booking While Sales Continue  
**Pack id:** `data-12-cancel-while-sales-continue`  
**Focus:** Cancel frees seats transactionally under concurrent sales

#### SITUATION
Ops cancels a booking during a sales spike. Seats must free for resale, refunds must line up, and other customers must still buy **different** seats on the same show. A cancel that locks the whole show table fails the day.

#### PLANTED SETUP
- Named booking with seats + captured payment.
- `clients/sales_spike.py` creates bookings on other seats of the same show during cancel.
- Starter may lock too wide (e.g. `LOCK TABLE shows`) or cancel non-transactionally.

#### TASKS
1. Cancel the named booking: status, seats freed, refund path as the ticket requires — in **one** transaction.
2. Concurrent bookings on other seats of the same show still succeed.
3. The cancelled seats become available to a later buyer.

#### GRADING
- Cancelled booking: status cancelled/refunded per ticket; seats free; refund row if required.
- Parallel creates on other seats succeed within budget.
- Oversell of the cancelled seats must not occur; those seats sellable after cancel.

#### LEARNING OBJECTIVES
- Cancel is a transactional write under concurrency, not a quiet admin update. Scope locks to the rows you need.

---

## Optional chapter — Design a Data Model (Maple Library)

**Placement.** Play shelf chapter **Optional · Design a Data Model (Maple Library)** (two labs). Linked from B0’s last section. Not a prerequisite for Chapter 1 Lab 1 or Chapter 4; does not alter the ShowSpot sequence.

**Why it exists.** Part A hands every ShowSpot lab a pre-agreed schema so learners practise **reading** and querying a live model. This optional chapter is the first time they **design** a model. Story: Maple Library is the institute’s central library; librarians used paper ledgers for daily operations and want a small relational model. Pack ids: `db-opt-01-er-model-quickcart`, `db-opt-02-ddl-quickcart`. Optional lab copy must **not** mention ShowSpot.

**Requirements.** At most **5 entities**, and only **one-to-many** links. Maple Library needs four: `members` (name, email), `authors`, `books` (`author_id`), `loans` (`member_id`, `book_id`, due date). Email is a column, not a table. DDL lab uses database `maple`.

### `db-opt-01-er-model-quickcart` — Investigate Maple Library's Paper Ledgers

**Tasks.** Investigation only (entity list of at most 5, modelling choices, relationship mappings). No files on the machine yet. **5 tokens.**

### `db-opt-02-ddl-quickcart` — Build Maple Library's Schema in Postgres

**Tasks.** Open-ended practice: implement the design from Lab 1 as Postgres tables on database `maple` in the machine terminal (`psql`), then validate (`\dt` / `\d`). **Practice lab — no graded Submit** (`platformSpec.practice: true`, 0 tokens).

**Learning outcome.** Investigate ledger facts → freely create the tables — a first model, kept separate from the main ShowSpot path.

---

## Learner UX

| Region | Behaviour |
| --- | --- |
| **Open** | Part A (`db-*`): Postgres-backed SQL workspace / terminal in the action bar. Part B: code-lab with the `booking-service` project. |
| **Brief** | Description · **Schema** · Solution · Submissions |
| **Schema tab** | Relational tables as Column / Type / Notes grids (+ Relationships). Sourced from `problemStatement.schema`. ShowSpot fixture: `backend/challenges/databases/_lib/showspot_schema.json`. |
| **SQL workspace** | Part A connects to the isolated Postgres lab database with a short connection banner. The SQL editor autosaves the learner's query; Submit executes it against the seeded ShowSpot database. |
| **IDE** | **Submit** |
| **Results** | Progress · Logs · Test cases |

---

## Locked defaults

| Decision | Choice |
| --- | --- |
| Panel id | `databases` only (no `sql` hub card) |
| Product | **ShowSpot** (ticketing); learner = backend intern |
| Part A packs | `db-01`…`db-15` · ShowSpot schema · Postgres · `play.panelId: databases` |
| Part A target engine | Postgres lab database + SQL client |
| Part B | `booking-service` · Postgres on `projects-lab` |
| Money | Integer cents |
| Removed from shelf | Key-value, search, polyglot; legacy orders-schema SQL path |

---

## Checklist

- [x] ShowSpot story + Chapter 1–3 lab titles, situations, schema, tasks  
- [x] Explain the data lifecycle and connect the Chapter 1–3 → Chapter 4 story transition  
- [x] Define Chapter 4 API-to-database implementation lab  
- [x] Add optional Maple Library data-modelling exercise (≤5 entities)  
- [x] Update `SWE_DATABASES_LAB_GUIDE.md` to match the revised story and Chapter 4 lab  
- [x] Re-skin pack **copy** for `db-01`…`db-15` to ShowSpot on Postgres (runtime still linux/`psql` until code-lab SQL client ships)  
- [x] Re-skin `data-01`…`data-04` titles/copy to booking-service (drop 22 Yards wording)  
- [x] Write full Chapter 5–6 lab specs (Situation / Tasks / Grading / objectives)  
- [x] Mirror Chapter 5–6 into `SWE_DATABASES_LAB_GUIDE.md`  
- [x] Part A seed/setup on ShowSpot only (Postgres `showspot`; legacy orders seed removed)  
- [x] Part A runtime cut over to learner-owned Postgres + psql on linux-lab
- [ ] Optional: code-lab SQL workspace (editor Submit path) beyond psql terminal  
- [ ] Merge `data-01`+`data-02` into one Trace lab when starters are ready  
- [x] Build Chapter 5–6 packs (`data-05`…`data-12`)  
- [x] Situations rule file for Databases (mirror HTTP / Git)  

