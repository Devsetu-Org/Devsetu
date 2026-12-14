# ShowSpot — Databases lab guide

Product story, problem statements, and learning intentions for Software Engineer → **Databases**.

**Product.** **ShowSpot** — a small ticketing startup. You join as a **backend intern** while the product is already operating. Customers book through the application; `booking-service` writes bookings, seats, and payments to **Postgres**. Chapters 1–3: investigate that existing data for support, ops, and finance. Chapters 4–6: help build the next version of `booking-service` and take ownership of persistence ahead of opening day.

**Stack.** **Postgres throughout** — Part A (learner-owned Postgres + `psql` on the linux lab box) and Part B (`booking-service` on `projects-lab`). No SQLite on this shelf.

| Part | Chapters | Engine | Workspace |
| --- | --- | --- | --- |
| **A — SQL fluency** | 1–3 | Postgres lab DB · learner is a SQL client | linux box + `psql` (Schema + SQL answers / Submit) |
| **B — Database in the app** | 4–6 | Postgres · `booking-service` | `code-lab` (editor + Submit) |

**Money.** Integer **cents** everywhere — never floats.

**Design specs.** [`SWE_DATABASES_CURRICULUM.md`](./SWE_DATABASES_CURRICULUM.md).

**Arc.**

| Ch | Theme | What it is |
| --- | --- | --- |
| 1 | Your First Week With the Data | Orient; read; filter; join; orphans; revenue |
| 2 | Reports the Team Runs On | GROUP BY warm-up, HAVING, subqueries, windows, CTEs, careful DML |
| 3 | Your First Writes | Transactions, indexes, EXPLAIN, N+1, add a column |
| 4 | The Booking Service Is Yours | Trace API → SQL; constraints; keep seats honest |
| 5 | Getting Ready for the Big Release | Safe migrations, backfills, indexes, pools |
| 6 | Opening Day | Concurrency, idempotent charge, holds, cancel under load |

### How data gets here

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

Chapter 4 returns to this flow and asks you to implement it. Document / KV / search / polyglot stay **off this shelf**.

---

## Chapter 1 — Your First Week With the Data

**Chapter intention.** Join ShowSpot while bookings already flow into Postgres. Start by looking around with single-table reads, then investigate related records: filters, joins, orphans, revenue rollups. Schema on the **Schema** tab.

**What learners should leave with.** Schema literacy; SELECT / WHERE comfort; INNER vs LEFT JOIN; aggregations; that application activity produced these rows.

### Get Oriented in the Booking Database

- **Pack id:** `db-00-orient-in-the-booking-data`
- **Difficulty:** L0
- **Brief:** Investigative first day — tables, basic `SELECT` / `WHERE`, primary vs foreign keys, Investigation checklist. No joins yet. No SQL answer file.

#### Problem statement

**SITUATION:**

Note box: this is **not** live production — a training database for new joinees, backfilled with booking history.

You just joined **ShowSpot** as a backend intern. You are in that training Postgres copy (same shape as production, not the real one). Day one is about looking, not changing. The brief defines table / row / column, primary key, foreign key, and `SELECT` / `WHERE` / `COUNT(*)`, then points at `\dt`, `\d`, and the Schema / ER Diagram tabs. One table at a time, read-only.

**YOUR TASK:**

1. List the tables and look at rows from `venues`, `movies`, `customers`, `bookings`.
2. Fill **Investigation**: venue count, Hyderabad venue, customer for phone `9876543210`, cancelled booking count, `bookings` PK, `show_id` → ?, `venue_id` → ?, Neon Express `runtime_min`.

#### Learning intention

Orient before joining: tables as grids, SELECT / WHERE, and that foreign keys are how ids point at other tables.

---

### Find a Customer's Cancelled Bookings at Galaxy Mall

- **Pack id:** `db-01-your-first-select`
- **Difficulty:** L0
- **Brief:** JOIN + WHERE — cancelled bookings for one phone at one venue over a weekend.

#### Problem statement

**SITUATION:**

Note box: training database (same as orientation), not live production.

Story: support ticket about cancelled Galaxy Mall bookings last weekend. Task: concrete filters (phone, venue, cancelled, date window) and result columns `booking_id`, `movie_title`, `starts_at`, `created_at`.

#### Learning intention

Bookings hold foreign keys; details live on related tables. Filters + joins answer a support ticket.

---

### Print the Guest List for a Private Screening

- **Pack id:** `db-02-where-with-multiple-conditions`
- **Difficulty:** L0
- **Brief:** INNER JOIN through `booking_seats` — guest checklist for a private premium show.

#### Problem statement

**SITUATION:**

Note box: training database.

Story: private premium screening (not public sale). Security at that screen needs a guest checklist — name + seat, seat order. Task: confirmed seats for `show_galaxy_fri_1930` as `customer_name`, `row_label`, `seat_number`, `booking_id`.

#### Learning intention

INNER JOIN walks booking → seat → customer. Multi-seat bookings become one row per seat.

---

### Find Payments With No Booking

- **Pack id:** `db-03-join-orders-to-customers`
- **Difficulty:** L1
- **Brief:** LEFT JOIN — orphan payments (`query.sql`) and never-sold seats (`query_b.sql`).

#### Problem statement

**SITUATION:**

Note box: training database.

Story: finance needs captured payments with no booking; ops needs Galaxy Mall seats never booked. Task: `query.sql` → `payment_id`, `amount_cents`, `created_at`; `query_b.sql` → `seat_id`, `venue_name`, `row_label`, `seat_number`.

#### Learning intention

LEFT JOIN finds orphans. INNER JOIN alone cannot.

---

### Report Daily Revenue per Venue

- **Pack id:** `db-04-left-join-find-orphan-records`
- **Difficulty:** L1
- **Brief:** COUNT / SUM / GROUP BY day and venue (confirmed only).

#### Problem statement

**SITUATION:**

Note box: training database.

Story: finance daily revenue snapshot for late November. Task (5 points): confirmed only; date window; one row per venue+day; columns `venue_name`, `day`, `booking_count`, `revenue_cents`; order by day, venue.

#### Learning intention

Aggregations roll many rows into one answer per group. Status filters decide what counts as revenue.

---

## Chapter 2 — Reports the Team Runs On

**Chapter intention.** Harder questions on the same Postgres database: GROUP BY warm-up, HAVING, subqueries, windows, CTEs, careful writes.

### Count Confirmed Bookings Per Show

- **Pack id:** `db-05-count-bookings-per-show` · **L1**
- **Focus:** GROUP BY + COUNT — confirmed bookings per scheduled show.

#### Problem statement

Note + story: ops wants a simple per-show booking tally before occupancy work. Task: `show_id`, `movie_title`, `starts_at`, `booking_count` (zeros included).

#### Learning intention

GROUP BY rolls bookings into one count per show; LEFT JOIN keeps empty shows.

---

### Flag Shows That Are Mostly Empty

- **Pack id:** `db-06-aggregations-daily-revenue` · **L1**
- **Focus:** GROUP BY + HAVING — scheduled shows under 20% occupancy.

#### Problem statement

Note + story: ops cancels underfilled screenings before more ad/staffing spend — scheduled shows under 20% confirmed occupancy. Task: `show_id`, `movie_title`, `starts_at`, `seats_sold`, `seat_capacity`, `occupancy`.

#### Learning intention

Occupancy is an aggregate. HAVING filters groups; filtering before aggregate fails.

---

### Find Customers Who Spend Above Average

- **Pack id:** `db-07-group-by-and-having` · **L1**
- **Focus:** Subquery — lifetime spend above average among bookers.

#### Problem statement

Note + story: growth VIP list from confirmed lifetime spend. Task: `customer_id`, `name`, `lifetime_cents` above the derived average.

#### Learning intention

Never-booked customers stay out of the average and the result.

---

### Track Opening-Night Sales Hour by Hour

- **Pack id:** `db-08-subquery-orders-above-average` · **L2**
- **Focus:** Window function — running confirmed sales for Neon Express opening night.

#### Problem statement

Note + story: Neon Express opening night **2026-11-28**. Task: `created_at`, `booking_id`, `running_count` ordered by time.

#### Learning intention

Windows keep row-level detail while adding running totals.

---

### Build the Weekly Founders Report

- **Pack id:** `db-09-window-functions-running-total` · **L2**
- **Focus:** CTEs — weekly venue revenue and refund rate (same week as Ch1 daily revenue).

#### Problem statement

Note + story: founders page for **24–30 Nov 2026**. Task: `venue_name`, `revenue_cents`, `refund_rate` (prefer `WITH`).

#### Learning intention

CTEs name each step so multi-metric reports stay readable.

---

### Fix a Wrong Price and Cancel a Show Safely

- **Pack id:** `db-10-cte-readable-complex-query` · **L1**
- **Focus:** Precise UPDATE — one price row; cancel one show + its confirmed bookings.

#### Problem statement

Note + story: fix `show_galaxy_fri_1930` price to `52000`; cancel `show_galaxy_wed_1100` and its confirmed bookings. Task in `writes.sql` — tight WHERE only.

#### Learning intention

Writes without a tight WHERE are data incidents.

---

## Chapter 3 — Your First Writes

**Chapter intention.** Transactions, indexes, EXPLAIN, N+1, small schema change — still on Postgres.

### Refund a Booking All or Nothing

- **Pack id:** `db-11-insert-update-delete-safely` · **L2**
- **Focus:** BEGIN / COMMIT / ROLLBACK across refunds, payments, bookings, seats.

### Speed Up Booking Search by Phone

- **Pack id:** `db-12-transactions-transfer-money` · **L1**
- **Focus:** `CREATE INDEX` on `customers.phone`; prove with EXPLAIN.

### Find Why the Seat Map Is Slow

- **Pack id:** `db-13-add-an-index-speed-up-search` · **L2**
- **Focus:** `EXPLAIN` / `EXPLAIN ANALYZE`; fix the access path.

### Load My Bookings in One Query

- **Pack id:** `db-14-explain-read-the-query-plan` · **L2**
- **Focus:** Kill N+1 — bookings + seats in one round trip.

### Add a Convenience Fee to Bookings

- **Pack id:** `db-15-n-plus-one-one-query-instead-of-fifty` · **L1**
- **Focus:** `ALTER TABLE … ADD COLUMN … DEFAULT` on Postgres.

---

## Chapter 4 — The Booking Service Is Yours

**Chapter intention.** Connect SQL fluency to application code. Trace a booking from API to Postgres; let constraints reject bad writes; keep seats sold in step with bookings. The ShowSpot schema is the starting point — not a second modelling exercise.

**Runtime.** `code-lab` · ephemeral Postgres · `booking-service`.

### Trace a Booking From API to Database

- **Pack id:** `data-01-open-the-connection` (merge with `data-02` next)
- **Difficulty:** L0–L1
- **Brief:** Connect, migrate established schema, persist booking + seats atomically, `/db/ping`.

#### Problem statement

**SITUATION:**

The team is rebuilding part of `booking-service`. Follow a customer request from the API into the database. Implement the persistence path that writes the familiar `bookings` / `booking_seats` rows. Do not redesign the domain model.

**YOUR TASK:**

1. Connect to Postgres; create the app database if needed.
2. Apply planted ShowSpot migrations / bootstrap.
3. Create booking + seats in one transaction; no partial rows on failure.
4. Return the expected HTTP response; prove rows exist.
5. `GET /db/ping` → **200** from a real query.

#### Learning intention

Customer action → HTTP → handler → repository → SQL transaction → persisted rows.

---

### Apply the ShowSpot Booking Schema

- **Pack id:** `data-02-model-22-yards`
- **Difficulty:** L1
- **Brief:** Init migration for the established ShowSpot tables (same as Part A).

#### Problem statement

**SITUATION:** Ship the agreed schema as `0001_init` up/down with FKs — venues through refunds. Not a new product model.

**YOUR TASK:** Fill up/down migrations; Submit migrates and checks the catalog.

#### Learning intention

Migrations are how the established model becomes real in the app database.

---

### Let the Database Reject Bad Bookings

- **Pack id:** `data-03-let-the-database-say-no` · **L1**
- UNIQUE / CHECK → HTTP **409**.

### Keep Seats Sold in Step With Bookings

- **Pack id:** `data-04-the-score-that-drifted` · **L2**
- Booking + seats + denormalized counter in one transaction.

---

## Chapter 5 — Getting Ready for the Big Release

**Chapter intention.** Evolve `booking-service` while customers keep buying: safe schema changes, batched backfills, hot-path indexes, and a pool that fails fast instead of hanging.

**What learners should leave with.** Expand / migrate / contract; keyset batching; `CREATE INDEX CONCURRENTLY` (or equivalent); pool size + checkout/statement timeouts.

**Status.** Packs + booking-service scaffolds on shelf (`data-05`…`data-08`).

### Move Seat Categories Without Downtime

- **Pack id:** `data-05-move-seat-categories`
- **Difficulty:** L1
- **Brief:** Expand / migrate / contract a seat-category change without blocking booking creates.

#### Problem statement

**SITUATION:**

Product splits and renames seat categories. A single locking rewrite of `seats` blocks evening sales. Ship it the production way: **expand** (additive shape), migrate / dual-write, then **contract** (drop the old shape) — while `POST /bookings` keeps working.

**YOUR TASK:**

1. Add the new category representation without removing the old one yet.
2. Backfill / dual-write so reads and writes stay consistent during cutover.
3. Keep booking creates green through the migration window.
4. Finish the contract step only when the ticket says it is safe.

#### Learning intention

Live DDL is multi-step. Downtime is optional; locking the hot table is not required.

*Overview (shelf):* Move seat categories without downtime.

---

### Backfill Booking Codes Without Blocking Sales

- **Pack id:** `data-06-backfill-booking-codes`
- **Difficulty:** L2
- **Brief:** Batched backfill of unique booking codes under live inserts.

#### Problem statement

**SITUATION:**

Every booking needs a public **booking code**. Historical rows are empty. One giant `UPDATE` locks the table while customers buy. Backfill in **batches** so live inserts keep succeeding.

**YOUR TASK:**

1. Backfill codes in bounded batches with a clear progress strategy.
2. Do not block or fail new booking creates during the backfill.
3. End with every in-scope booking having a non-null unique code.

#### Learning intention

Large backfills are products of batching and concurrency awareness, not one giant statement.

*Overview (shelf):* Backfill booking codes without blocking sales.

---

### Index the Queries Opening Day Will Hit

- **Pack id:** `data-07-index-opening-day-queries`
- **Difficulty:** L2
- **Brief:** Index phone lookup, seat map, and my-bookings; prefer non-blocking builds.

#### Problem statement

**SITUATION:**

Load tests show opening-day queries still sequential-scan large tables. Add the indexes those plans need — without a migration that locks writes for the whole build when the ticket forbids it.

**YOUR TASK:**

1. `EXPLAIN` / `EXPLAIN ANALYZE` each hot query; record the slow step.
2. Add indexes that make those plans selective.
3. Prefer non-blocking index builds where the ticket requires them.
4. Keep result sets identical.

#### Learning intention

Indexes are for real query shapes. Building them can lock — plan for that on a live service.

*Overview (shelf):* Index the queries opening day will hit.

---

### Stop Requests Hanging When Bookings Open

- **Pack id:** `data-08-stop-requests-hanging`
- **Difficulty:** L2
- **Brief:** Fix pool exhaustion — fail fast or succeed; never hang forever.

#### Problem statement

**SITUATION:**

When a popular show opens, every request holds a DB connection too long. The pool empties; new requests hang. Postgres is up — the API looks down.

**YOUR TASK:**

1. Confirm pool wait / exhaustion under the planted load.
2. Fix pool size, checkout timeout, statement timeout, and/or query duration so requests fail fast or succeed.
3. Keep correct booking behaviour under the allowed concurrency.

#### Learning intention

Connections are finite. Hung checkouts are a product bug; tune pool and timeouts on purpose.

*Overview (shelf):* Stop requests hanging when bookings open.

---

## Chapter 6 — Opening Day

**Chapter intention.** Concurrent customers, payments, holds, and cancels — keep seats and money correct when everyone hits buy at once.

**What learners should leave with.** DB-enforced uniqueness under races; idempotent charges; hold expiry vs payment; scoped transactional cancel.

**Status.** Packs + booking-service scaffolds on shelf (`data-09`…`data-12`).

### Stop Two People Booking the Same Seat

- **Pack id:** `data-09-two-people-same-seat`
- **Difficulty:** L2
- **Brief:** Concurrent confirms → exactly one success; loser **409**; no half-booked seat.

#### Problem statement

**SITUATION:**

Two customers hit **Buy** on the same seat at the same moment. Both must not get a confirmation. One clear winner; one clear conflict.

**YOUR TASK:**

1. Concurrent confirms for the same show+seat → exactly one success.
2. The loser gets **409**, not a silent double book.
3. Survive a crash mid-write without a half-booked seat.

#### Learning intention

Uniqueness plus transactions beat check-then-insert under concurrency.

*Overview (shelf):* Stop two people booking the same seat.

---

### Charge Each Booking Only Once

- **Pack id:** `data-10-charge-once`
- **Difficulty:** L2
- **Brief:** Idempotency key on payment capture — retries must not double-charge.

#### Problem statement

**SITUATION:**

The payment client retries when the network flakes. Without an idempotency token, the same booking is charged twice.

**YOUR TASK:**

1. Require an idempotency token on capture.
2. Same token + body replays the first outcome — one payment row.
3. Same token + different body → **409**; missing token → **400**.

#### Learning intention

At-least-once payment clients need idempotent charges. Stored outcome beats “check if already paid” races.

*Overview (shelf):* Charge each booking only once.

---

### Handle a Seat Hold That Expires Mid-Payment

- **Pack id:** `data-11-hold-expires-mid-payment`
- **Difficulty:** L2
- **Brief:** Expired holds cannot confirm; late payment must not oversell.

#### Problem statement

**SITUATION:**

A customer **holds** a seat while paying. If the hold expires before capture finishes, someone else may take the seat. Paying on an expired hold creates an oversell.

**YOUR TASK:**

1. Expired holds cannot be confirmed.
2. Payment after expiry fails cleanly and charges nothing (or rolls back).
3. Another customer can book the seat after expiry; in-time payment still succeeds.

#### Learning intention

Time-bounded holds are part of the concurrency model. Expiry and payment must agree.

*Overview (shelf):* Handle a seat hold that expires mid-payment.

---

### Cancel a Booking While Sales Continue

- **Pack id:** `data-12-cancel-while-sales-continue`
- **Difficulty:** L2
- **Brief:** Cancel frees seats in one transaction while other seats on the show still sell.

#### Problem statement

**SITUATION:**

Ops cancels a booking during a sales spike. Seats must free, refunds must line up, and other customers must still buy **different** seats on the same show.

**YOUR TASK:**

1. Cancel the named booking (status, seats freed, refund path) in one transaction.
2. Concurrent bookings on other seats of the same show still succeed.
3. The cancelled seats become available to a later buyer.

#### Learning intention

Cancel is a transactional write under concurrency. Scope locks to the rows you need.

*Overview (shelf):* Cancel a booking while sales continue.

---

## Optional — Design a Data Model (Maple Library)

**Shelf.** Chapter kicker **Optional** · title **Design a Data Model (Maple Library)** · packs `db-opt-01-er-model-quickcart`, `db-opt-02-ddl-quickcart`. Pointed from B0; **not** on the main ShowSpot path and **not** a Chapter 4 prerequisite.

**Story.** Maple Library is the institute’s **central library**. Librarians ran daily operations from **paper ledgers** (members, shelf titles/authors, loans). They want a small relational model. Cap is **5 entities**. The ledgers need four, and every link is one-to-many. No ShowSpot wording in these labs; database name is `maple`.

| Entity | Role |
| --- | --- |
| `members` | name, email (email is a column) |
| `authors` | one author, many books |
| `books` | title, `author_id` |
| `loans` | `member_id`, `book_id`, due date |

| Lab | Deliverable |
| --- | --- |
| `db-opt-01` | Investigation only (≤5 entities, modelling choices, relationship mappings) · 5 tokens |
| `db-opt-02` | Open-ended practice — build Lab 1’s design on `maple` in the terminal and validate · practice (no Submit) |

**Why separate.** Part A hands you an agreed ShowSpot model on purpose. These two labs are the first design practice on a smaller story.

---

## Shared schema (Part A)

| Table | Role |
| --- | --- |
| `venues` | `id`, `name`, `city` |
| `seats` | `id`, `venue_id`, `row_label`, `seat_number`, `category` |
| `movies` | `id`, `title`, `runtime_min` |
| `shows` | `id`, `venue_id`, `movie_id`, `starts_at`, `base_price_cents`, `status` |
| `customers` | `id`, `name`, `phone`, `email` |
| `bookings` | `id`, `show_id`, `customer_id`, `status`, `total_cents`, `created_at` |
| `booking_seats` | `booking_id`, `seat_id` |
| `payments` | `id`, `booking_id` (nullable orphans), `amount_cents`, `status`, `created_at` |
| `refunds` | `id`, `booking_id`, `payment_id`, `amount_cents`, `created_at` |
