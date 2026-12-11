#!/usr/bin/env python3
"""Elaborate Databases pack descriptions to Git/Linux Situation depth."""
from __future__ import annotations

import json
from pathlib import Path

PACKS = Path(__file__).resolve().parents[1] / "challenges" / "packs"

# (description, overview, brief, hints)
COPY: dict[str, tuple[str, str, str, list[str]]] = {}

COPY["db-01-your-first-select"] = (
    """**SITUATION:**

You just joined **ShowSpot** as a backend intern. ShowSpot sells cinema and event tickets; customers pick a show and seats in the app, and `booking-service` writes the result to the booking database. That database holds about the last year of booking history. You are not building the service yet — your first week is read-only: support, ops, and finance ping you with questions, and you answer from the live data.

Support has a customer on the phone. They want every **cancelled** booking for phone `9876543210` at **Galaxy Mall Cinema** over last weekend (28–29 Nov 2026): which booking, which movie, when the show starts, and when the booking was created.

A row in `bookings` mostly stores ids. The phone lives on `customers`, the show start on `shows`, the movie title on `movies`, and the venue name on `venues` (through `screens`). You will **join** those tables so one result row carries the details support needs. Column layouts are on the **Schema** tab.

Land in the ShowSpot database shell. Write your query under `~/answers/query.sql`. Read-only — do not change any rows.

**YOUR TASK:**

1. Return cancelled bookings that match every filter: phone `9876543210`, venue `Galaxy Mall Cinema`, status `cancelled`, and `created_at` in `[2026-11-28, 2026-11-30)`.
2. Join `bookings` to `customers`, `shows`, `movies`, `screens`, and `venues` so phone, movie title, show start, and venue come from those tables.
3. Columns, in order: `booking_id`, `movie_title`, `starts_at`, `created_at` — sorted by `created_at`, then `booking_id`.
4. Leave the database unchanged.
""",
    "Pull cancelled bookings for phone 9876543210 at Galaxy Mall Cinema over the weekend of 28–29 Nov 2026.",
    "Cancelled bookings for phone 9876543210 at Galaxy Mall Cinema, 28–29 Nov 2026.",
    [
        "Schema tab: `customers`, `bookings`, `shows`, `movies`, `screens`, `venues`.",
        "JOIN bookings to the tables that hold phone, movie title, show start, and venue name — those are not columns on `bookings`.",
        "Half-open created_at range: `>= '2026-11-28 00:00:00'` and `< '2026-11-30 00:00:00'`.",
        "Save SQL to `~/answers/query.sql`. You land in `sqlite3 ~/showspot.db`. Submit runs your saved query against the seeded ShowSpot database.",
    ],
)

COPY["db-02-where-with-multiple-conditions"] = (
    """**SITUATION:**

Still your first week at **ShowSpot**. You are the backend intern who answers from the booking database while `booking-service` keeps writing new rows. Ops runs the door at Galaxy Mall Cinema. Before the Friday 19:30 screening they need a **door list**: every seat that should open for that show, with the customer name on the booking — not a marketing export, the list ushers actually check.

The show id is `show_galaxy_fri_1930`. Only **confirmed** bookings count; cancelled or refunded seats must not appear or someone walks into a seat that was given up. Produce one row per seat: customer name, row label, seat number, and booking id. Sort by row, then seat number, so ushers can walk the house in order.

You will join `bookings` to `customers`, and through `booking_seats` to `seats`. The Schema tab has every column. This shift is read-only — do not change any rows. Write the query under `~/answers/query.sql`.

**YOUR TASK:**

1. Build the door list for `show_galaxy_fri_1930` using only bookings with `status = confirmed`.
2. One row per seat with customer name, `row_label`, `seat_number`, and `booking_id`.
3. Order by `row_label`, then `seat_number`, then `booking_id`.
4. Leave the database unchanged.
""",
    "Door list for show_galaxy_fri_1930 — confirmed seats with customer name.",
    "Confirmed door list for the Galaxy Friday 19:30 show.",
    [
        "Join `bookings` → `customers` and `bookings` → `booking_seats` → `seats`.",
        "Filter `b.show_id = 'show_galaxy_fri_1930'` and `b.status = 'confirmed'`.",
        "Order by row, seat number, booking id.",
        "Save to `~/answers/query.sql`. Submit runs it on the seeded ShowSpot database.",
    ],
)

COPY["db-03-join-orders-to-customers"] = (
    """**SITUATION:**

Finance is closing the books for the weekend and reconciling card captures against ShowSpot bookings. Most payments point at a real `booking_id`. A few do not: the `booking_id` is NULL, or it names a booking that was never written. Those are **orphan payments** — money moved at the gateway, but ShowSpot has nothing to attach it to. Settlement reports blow up until they are found.

A **LEFT JOIN** keeps every row from the left table even when the right side has no match. Start from `payments`, join to `bookings`, and keep the rows where the booking side comes back **NULL**. That is the orphan list.

You are still read-only. Schema tab shows `payments` and `bookings`. Save SQL under `~/answers/query.sql`.

**YOUR TASK:**

1. Find every payment with no matching row in `bookings` (NULL `booking_id` or a dangling id).
2. Return `payment_id`, `amount_cents`, `status`, and `booking_id`, ordered by `payment_id`.
3. Leave the database unchanged.
""",
    "List orphan payments — captures with no matching booking row.",
    "Payments with NULL or dangling booking_id via LEFT JOIN.",
    [
        "LEFT JOIN `payments` to `bookings` on `payments.booking_id = bookings.id`.",
        "Keep rows where the booking side is NULL.",
        "Save to `~/answers/query.sql`. Submit runs it on the seeded ShowSpot database.",
    ],
)

COPY["db-04-left-join-find-orphan-records"] = (
    """**SITUATION:**

Finance wants a morning snapshot: how much **confirmed** booking revenue landed at each venue on each calendar day. Ops uses the same rollup to spot quiet houses before they spend more on ads. Cancelled and refunded bookings are noise here — only **confirmed** `total_cents` counts as revenue.

You will join bookings through shows and screens to `venues`, then **aggregate**: `GROUP BY` venue and the date of `created_at`, `SUM` the cents, `COUNT` the bookings. One row per venue per day is enough for the spreadsheet they paste into Slack.

Read-only. Write `~/answers/query.sql`.

**YOUR TASK:**

1. For each venue and calendar day, report confirmed revenue cents and booking count.
2. Columns: `venue_name`, `day`, `revenue_cents`, `bookings` — ordered by day, then venue name.
3. Leave the database unchanged.
""",
    "Daily confirmed revenue and booking counts per venue.",
    "GROUP BY venue + day for confirmed booking revenue.",
    [
        "Join bookings → shows → screens → venues; filter `status = 'confirmed'`.",
        "Group by venue name and `date(created_at)`.",
        "Save to `~/answers/query.sql`. Submit runs it on the seeded ShowSpot database.",
    ],
)

COPY["db-06-aggregations-daily-revenue"] = (
    """**SITUATION:**

Ops wants to cancel underperforming shows before more marketing spend hits them. Flag every **scheduled** show whose confirmed bookings fill **under 20%** of that screen's seats.

**Occupancy** here means: count of distinct seats on confirmed bookings for the show, divided by how many seats the screen has. A show at 5% full is a candidate; a nearly sold-out screen is not.

**GROUP BY** builds one row per show. **HAVING** filters those groups after the aggregates run — like WHERE, but it can use `COUNT` / ratios. Filtering with WHERE before you aggregate would drop seats incorrectly.

Schema tab shows `shows`, `seats`, `bookings`, `booking_seats`, `movies`. Read-only.

**YOUR TASK:**

1. List scheduled shows under 20% occupancy: show id, movie title, `starts_at`, seats sold, seat capacity, occupancy ratio.
2. Only `shows.status = 'scheduled'`. Order by occupancy ascending, then show id.
3. Leave the database unchanged.
""",
    "Flag scheduled shows under 20% occupancy with GROUP BY + HAVING.",
    "Scheduled shows with confirmed occupancy under 20%.",
    [
        "Occupancy = confirmed distinct seats / screen seat count.",
        "HAVING filters groups after aggregation — not WHERE before GROUP BY.",
        "Join shows → movies; seats on the show's screen; LEFT JOIN confirmed bookings → booking_seats.",
        "Save to `~/answers/query.sql`. Submit runs it on the seeded ShowSpot database.",
    ],
)

COPY["db-07-group-by-and-having"] = (
    """**SITUATION:**

Growth wants a short VIP list: customers whose **lifetime spend** is above average. Lifetime spend means the sum of `total_cents` on their **confirmed** bookings. Customers who never confirmed a booking are out of both the average and the result.

A **subquery** (or CTE) can compute that average once; the outer query keeps only customers above it. Hard-coding yesterday's average fails when the seed changes — derive it from the data.

Read-only. Schema: `customers`, `bookings`.

**YOUR TASK:**

1. List customers whose confirmed lifetime spend is above the average among customers with at least one confirmed booking.
2. Columns: `customer_id`, `name`, `lifetime_cents` — order by lifetime spend descending, then customer id.
3. Leave the database unchanged.
""",
    "Customers whose confirmed lifetime spend beats the average spender.",
    "Above-average lifetime confirmed spend via subquery/CTE.",
    [
        "Build per-customer SUM of confirmed `total_cents`, then compare to AVG of those sums.",
        "Exclude customers with zero confirmed bookings from the average and the result.",
        "Save to `~/answers/query.sql`. Submit runs it on the seeded ShowSpot database.",
    ],
)

COPY["db-08-subquery-orders-above-average"] = (
    """**SITUATION:**

Opening night for **Neon Express** (`movie_neon`) on **2026-11-28**. Founders want to watch confirmed sales accumulate through the evening — not a single total, but a **running count** as each booking lands.

A **window function** (`COUNT(*) OVER (... ORDER BY ...)`) computes across related rows without collapsing them the way GROUP BY does. Each booking keeps its own row; the running count grows beside it.

Ticket night is the calendar day of `created_at`. Only **confirmed** bookings for that movie count. Order by time, then booking id, so the series is stable.

**YOUR TASK:**

1. For confirmed Neon Express bookings on 2026-11-28, return `created_at`, `booking_id`, and a `running_count` that never decreases.
2. Order by `created_at`, then `booking_id`.
3. Leave the database unchanged.
""",
    "Running confirmed sales for Neon Express on opening night.",
    "Window COUNT for opening-night Neon Express bookings.",
    [
        "Filter `shows.movie_id = 'movie_neon'`, confirmed, `date(created_at) = '2026-11-28'`.",
        "Use `COUNT(*) OVER (ORDER BY created_at, id)` (or equivalent).",
        "Save to `~/answers/query.sql`. Submit runs it on the seeded ShowSpot database.",
    ],
)

COPY["db-09-window-functions-running-total"] = (
    """**SITUATION:**

Every Monday the founders want one page: per venue for last week — how much confirmed revenue came in, and how often bookings ended **refunded**. The week window is **2026-11-24** through **2026-11-30** (inclusive) by booking `created_at`.

The query is multi-step: scope the week's bookings, attach venues, aggregate revenue, compute refund rate. Build it with **CTEs** (`WITH ...`) — named subqueries — so each step stays readable instead of one nested tangle.

**Refund rate** here: refunded bookings / (confirmed + refunded) in that window for the venue. Order venues by revenue descending.

**YOUR TASK:**

1. One row per venue: `venue_name`, `revenue_cents` (confirmed only), `refund_rate`.
2. Use at least one CTE. Scope `created_at` to 2026-11-24…2026-11-30. Order by revenue descending, then venue name.
3. Leave the database unchanged.
""",
    "Weekly founders report: revenue and refund rate per venue via CTEs.",
    "CTE-based weekly venue revenue and refund rate.",
    [
        "WITH scoped AS (... confirmed|refunded in the week ...) then aggregate per venue.",
        "Revenue sums confirmed `total_cents` only; refund_rate uses both statuses.",
        "Save to `~/answers/query.sql`. Submit runs it on the seeded ShowSpot database.",
    ],
)

COPY["db-10-cte-readable-complex-query"] = (
    """**SITUATION:**

Two write tickets landed on your desk the same morning.

First: recliner seats for show `show_galaxy_fri_1930` show the wrong price in `show_seat_prices` (`99999` cents). Fix **only** that show's recliner row to `52000`. Leave every other price — other categories on that show, and recliners on other shows — alone. A missing WHERE would rewrite the whole price list.

Second: ops is pulling the quiet midweek show `show_galaxy_wed_1100`. Set that show to **cancelled**, and set its **confirmed** bookings to **cancelled** so the door list and revenue reports stay honest. Do not touch bookings on other shows.

**UPDATE** changes data; the WHERE clause is the safety rail. Save the SQL under `~/answers/writes.sql` and apply it to the ShowSpot database.

**YOUR TASK:**

1. Set recliner `price_cents` to `52000` for `show_galaxy_fri_1930` only.
2. Cancel `show_galaxy_wed_1100` and its confirmed bookings.
3. Leave all other shows, prices, and bookings unchanged.
""",
    "Fix one recliner price and cancel one show — precise WHERE on UPDATE.",
    "Targeted UPDATEs for price fix and show cancel.",
    [
        "UPDATE show_seat_prices … WHERE show_id = … AND category = 'recliner'.",
        "UPDATE shows / bookings with matching show_id; only confirmed bookings flip to cancelled.",
        "Save to `~/answers/writes.sql` and apply with `sqlite3 ~/showspot.db < ~/answers/writes.sql`.",
    ],
)

COPY["db-11-insert-update-delete-safely"] = (
    """**SITUATION:**

A customer was charged for booking `book_refund_me`, then ops cancelled them at the door. Finance needs a clean **refund**: insert a `refunds` row, mark payment `pay_refund_target` as **refunded**, mark the booking **refunded**, and delete its `booking_seats` so those seats can sell again.

If you insert the refund and then fail before freeing seats, money and inventory disagree. A **transaction** groups several writes so they **commit** together or **roll back** together — all or nothing.

Save the script under `~/answers/refund.sql` and apply it. Use `BEGIN` … `COMMIT` (and `ROLLBACK` if you are practising a failure path).

**YOUR TASK:**

1. In one transaction for `book_refund_me`: insert a refund, set the payment and booking to `refunded`, and delete `booking_seats` for that booking.
2. Leave other bookings and payments untouched.
""",
    "Refund a booking all or nothing in one transaction.",
    "BEGIN…COMMIT across refunds, payments, bookings, booking_seats.",
    [
        "BEGIN; INSERT refunds; UPDATE payments; UPDATE bookings; DELETE booking_seats; COMMIT;",
        "Payment id is `pay_refund_target`; amount 35000 cents.",
        "Save to `~/answers/refund.sql` and apply it against `~/showspot.db`.",
    ],
)

COPY["db-12-transactions-transfer-money"] = (
    """**SITUATION:**

Support's "find customer by phone" search crawls on a large `customers` table. They filter on `phone` with no index, so the database walks far more rows than it needs.

An **index** is a lookup structure the database can use to find matching rows quickly — like a book index instead of scanning every page. Add an index on `customers(phone)` so phone lookup is selective. Do not change query results; only the access path should improve.

Save the DDL under `~/answers/index.sql` and apply it. The lab database already has thousands of planted customers so the need for an index is real.

**YOUR TASK:**

1. Create an index that supports lookup by `customers.phone`.
2. Leave table data unchanged.
""",
    "Add an index on customers.phone for support lookup.",
    "CREATE INDEX on customers(phone).",
    [
        "CREATE INDEX … ON customers (phone);",
        "Save DDL to `~/answers/index.sql` and apply it.",
        "Submit checks the index catalog on the ShowSpot database.",
    ],
)

COPY["db-13-add-an-index-speed-up-search"] = (
    """**SITUATION:**

The seat-map query for a busy show — which seats are already taken — feels slow. Before you guess, ask the database what it is doing.

**EXPLAIN QUERY PLAN** (and friends) show whether a query walks a whole table or uses an index. For show `show_galaxy_fri_1930`, the path usually joins bookings to `booking_seats`. If `booking_seats` is scanned end-to-end, add an index that matches how you look up seats by booking (typically `booking_seats(booking_id)`).

Write what you saw in `~/answers/plan.txt`, put the DDL in `~/answers/index.sql`, and apply the index. Result rows for the seat map must stay the same — only the plan changes.

**YOUR TASK:**

1. Explain the seat-map access path for `show_galaxy_fri_1930`; record the slow step in `~/answers/plan.txt`.
2. Add an index that helps `booking_seats` lookups; save and apply `~/answers/index.sql`.
3. Keep seat-map results identical.
""",
    "EXPLAIN the seat-map query and index booking_seats for selective lookups.",
    "Diagnose seat-map plan; index booking_seats.",
    [
        "Run EXPLAIN QUERY PLAN on a bookings→booking_seats query for the show.",
        "CREATE INDEX on booking_seats(booking_id) (or equivalent).",
        "Save plan notes and DDL; apply the index on `~/showspot.db`.",
    ],
)

COPY["db-14-explain-read-the-query-plan"] = (
    """**SITUATION:**

The "My bookings" screen for customer `cust_ria` used to load their bookings, then run **one query per booking** to fetch seats. With twenty bookings that is twenty-one round trips — the classic **N+1** problem.

Replace that with **one** SQL statement that returns each booking with its seats (LEFT JOIN so bookings with no seats still appear). Stable order matters for the UI: booking time, booking id, then seat row and number.

Read-only. Save under `~/answers/query.sql`.

**YOUR TASK:**

1. Return `booking_id`, `status`, `row_label`, `seat_number` for `cust_ria` in a single statement.
2. Include bookings that have no seats. Order by booking `created_at`, booking id, row, seat number.
3. Leave the database unchanged.
""",
    "Load cust_ria bookings and seats in one JOIN query (kill N+1).",
    "One query for my bookings + seats via LEFT JOIN.",
    [
        "FROM bookings LEFT JOIN booking_seats LEFT JOIN seats WHERE customer_id = 'cust_ria'.",
        "One statement only — no per-booking loop.",
        "Save to `~/answers/query.sql`. Submit compares row payload to the reference join.",
    ],
)

COPY["db-15-n-plus-one-one-query-instead-of-fifty"] = (
    """**SITUATION:**

Product adds a **convenience fee** on every booking. Existing rows must keep working: add `convenience_fee_cents` to `bookings` as NOT NULL with default `0` so old reads do not break. Then set fee `1500` on booking `book_ria_ok` only — leave every other booking at the default.

This is a small **schema change** plus a targeted backfill. You are not doing expand/migrate/contract yet (that comes later when the service is live under load); here the lab database can take a straightforward `ALTER TABLE`.

Save under `~/answers/migration.sql` and apply it.

**YOUR TASK:**

1. Add `bookings.convenience_fee_cents INTEGER NOT NULL DEFAULT 0`.
2. Set `convenience_fee_cents = 1500` on `book_ria_ok` only.
3. Leave other bookings at `0`.
""",
    "Add convenience_fee_cents with default 0; set one booking to 1500.",
    "ALTER bookings add convenience fee column and targeted UPDATE.",
    [
        "ALTER TABLE bookings ADD COLUMN convenience_fee_cents INTEGER NOT NULL DEFAULT 0;",
        "UPDATE only `book_ria_ok`.",
        "Save to `~/answers/migration.sql` and apply against `~/showspot.db`.",
    ],
)

# ----- Part B -----

COPY["data-01-open-the-connection"] = (
    """**SITUATION:**

You have spent your first weeks answering support and finance from ShowSpot's booking data. Now engineering is rebuilding part of **booking-service**, and you own the path from an HTTP request into Postgres.

A customer books seats in the app. The frontend calls your service. Your job is to open a real database connection, apply the bootstrap migration so the ShowSpot tables exist, answer `/db/ping` from `app_meta`, and persist a booking with its seats when `POST /bookings` succeeds.

Until the connection and migration work, the API cannot prove it reached the database. Until the insert path works, a 201 response is a lie.

The starter service is incomplete — wire `db`, `migrate`, and `repo` so health checks and a sample booking survive Submit.

**YOUR TASK:**

1. Connect to the lab Postgres using the planted env (`PGHOST`, `PGPORT`, `PGUSER`, `PGDATABASE`).
2. Apply the bootstrap migration so ShowSpot tables (and `app_meta`) exist.
3. Make `GET /db/ping` return ok from `app_meta`.
4. Persist `POST /bookings` with booking + `booking_seats` rows.
""",
    "Connect Postgres, migrate ShowSpot schema, ping app_meta, persist booking+seats.",
    "Trace API → database: connect, migrate, ping, write booking.",
    [
        "Use the planted PG* env vars — do not hard-code a laptop DSN.",
        "Run versioned migrations on startup before serving traffic.",
        "`/db/ping` should read `app_meta.service_name`.",
        "Submit starts Postgres + the service and hits health, ping, and booking create.",
    ],
)

COPY["data-02-model-22-yards"] = (
    """**SITUATION:**

The booking-service rebuild needs the **established** ShowSpot schema in a proper migration — not a one-off script someone ran by hand. Cities, venues, screens, seats, movies, shows, customers, bookings, booking_seats, payments, refunds, and `app_meta` are already agreed with product. You are not redesigning them; you are encoding that model so every environment gets the same tables.

An **up** migration creates the shape; a **down** migration can tear it down in dev. Amounts stay integer **cents**. The service should apply the migration on boot before it accepts traffic.

**YOUR TASK:**

1. Author the init migration for the established ShowSpot tables (including `app_meta`).
2. Ensure the service applies it cleanly on startup.
3. Do not invent a parallel booking model — match the Schema / curriculum tables.
""",
    "Init migration for the established ShowSpot booking tables.",
    "Encode ShowSpot DDL as a versioned migration applied on boot.",
    [
        "Mirror the ShowSpot schema: bookings reference shows and customers; seats via booking_seats.",
        "Integer cents for money columns.",
        "Submit checks tables exist after migrate and a booking path can run.",
    ],
)

COPY["data-03-let-the-database-say-no"] = (
    """**SITUATION:**

Invalid bookings were slipping through when the API trusted only application checks. Duplicate seat lines, missing foreign keys, or bad statuses should die in the **database** — with constraints — and the API should translate that into a clear **409** (or equivalent conflict) instead of a 500 or a silent partial write.

Constraints are the last line of defence when two code paths forget the same rule. Plant the rules in Postgres; map violations in the repository layer.

**YOUR TASK:**

1. Add the constraints the ticket requires (uniqueness / FKs / checks on the booking path).
2. On violation, fail the write and return **409** to the client — not a half-written booking.
3. Keep valid bookings returning **201**.
""",
    "Database constraints reject bad bookings; API returns 409.",
    "Constraints + conflict mapping on the booking write path.",
    [
        "Prefer UNIQUE / FOREIGN KEY / CHECK over application-only validation.",
        "Catch unique_violation / foreign_key_violation and map to HTTP 409.",
        "Submit posts valid and invalid payloads and checks status codes + table state.",
    ],
)

COPY["data-04-the-score-that-drifted"] = (
    """**SITUATION:**

ShowSpot keeps a fast **seats sold** (or similar) figure next to each show for ops dashboards. After a rush, that counter drifted from the real `booking_seats` rows. Ops trusted the counter; finance trusted the seats table. They must stay equal.

Insert the booking, insert its seat rows, and bump the show counter in **one** database transaction. If any step fails, none of it should stick — otherwise you recreate the drift.

**YOUR TASK:**

1. Write booking + `booking_seats` + show sold-counter update in a single transaction.
2. On failure mid-way, leave seats and counter unchanged.
3. A successful booking leaves counter equal to actual sold seats for that show.
""",
    "Keep seats_sold in step with booking_seats via one transaction.",
    "Booking, seats, and counter commit together.",
    [
        "BEGIN → insert booking → insert booking_seats → update show counter → COMMIT.",
        "Any error must ROLLBACK all three.",
        "Submit checks counter against COUNT of booking_seats after creates.",
    ],
)

COPY["data-05-move-seat-categories"] = (
    """**SITUATION:**

Product is splitting and renaming seat categories before the big release. A single locking rewrite of the `seats.category` column — one giant UPDATE under an exclusive lock — blocks evening `POST /bookings` while customers are still buying.

Ship the change the production way: **expand** (add a new representation without dropping the old one), **migrate** / dual-write so old and new stay consistent, then **contract** (drop or rename away the old shape) only when dual-running is safe. Mapping starts with `recliner` → `premium_recliner`.

The starter's `/admin/migrate-categories` path is a stub. Replace it with a safe cutover. Submit will create bookings during the window — those creates must stay green.

**YOUR TASK:**

1. Add the new category representation without removing the old one yet (expand).
2. Backfill / dual-write so reads and writes stay consistent during cutover.
3. Keep booking creates succeeding through the migration window.
4. Finish the contract step only when the ticket says dual-running is safe.
""",
    "Expand / migrate / contract seat categories without locking booking creates.",
    "Safe seat-category cutover while POST /bookings stays green.",
    [
        "Add something additive first (e.g. `category_v2`) before dropping `category`.",
        "Avoid ACCESS EXCLUSIVE rewrites of the whole seats table during live creates.",
        "Submit calls migrate and creates bookings in the same window.",
    ],
)

COPY["data-06-backfill-booking-codes"] = (
    """**SITUATION:**

Every booking needs a public **booking code** for support and tickets. Historical rows still have `code` NULL. A single giant `UPDATE bookings SET code = …` locks the table while customers buy — opens will fail or stall.

Backfill in **batches**: take a bounded slice of NULL codes, write unique values, repeat until none remain. Live inserts must keep succeeding during the job. End state: every in-scope booking has a non-null unique code.

The starter `/admin/backfill-codes` is unimplemented — replace it with a batched strategy (keyset or id-range loops).

**YOUR TASK:**

1. Backfill `bookings.code` in bounded batches with a clear progress strategy.
2. Do not block or fail new booking creates during the backfill.
3. Finish with every in-scope booking holding a non-null unique code.
""",
    "Batched unique booking-code backfill under live inserts.",
    "Backfill bookings.code in batches without blocking sales.",
    [
        "Loop UPDATE … WHERE code IS NULL ORDER BY id LIMIT N until drained.",
        "Codes must be unique (`BK-` || id is fine if unique).",
        "Submit plants NULL codes, runs backfill, and checks uniqueness.",
    ],
)

COPY["data-07-index-opening-day-queries"] = (
    """**SITUATION:**

Load tests for opening day still show sequential scans on the hot paths: support lookup by phone, seat map for a show, and "my bookings." Those queries need **indexes** so Postgres can find rows without reading entire tables.

Prefer **non-blocking** builds (`CREATE INDEX CONCURRENTLY`) when the ticket forbids locking writers for the whole build. Concurrent index builds cannot run inside a transaction block — plan the admin path accordingly.

Wire `/admin/ensure-indexes` to create what EXPLAIN says you need. Result sets stay identical; only plans change.

**YOUR TASK:**

1. Identify the hot queries (phone, seat map, my bookings) and what they filter/join on.
2. Add indexes that make those plans selective — prefer CONCURRENTLY where required.
3. Keep result sets identical.
""",
    "Index phone, seat-map, and my-bookings paths; prefer non-blocking builds.",
    "Opening-day hot-path indexes via ensure-indexes.",
    [
        "Likely: customers(phone), bookings(customer_id), bookings(show_id), booking_seats(seat_id).",
        "CREATE INDEX CONCURRENTLY cannot run inside a transaction block.",
        "Submit calls /admin/ensure-indexes and checks pg_indexes.",
    ],
)

COPY["data-08-stop-requests-hanging"] = (
    """**SITUATION:**

When a popular show opens, every request holds a database connection too long. The pool empties; new requests wait forever. Postgres is healthy — the API looks down.

The starter uses a tiny pool and holds connections while sleeping. Fix **pool size**, **checkout timeout**, and/or query duration so requests **fail fast** (e.g. 503) or succeed — never hang past the client's budget.

Under Submit's concurrent booking burst, every request must return within the time limit.

**YOUR TASK:**

1. Confirm pool wait / exhaustion under the planted load.
2. Fix pool size, checkout timeout, statement timeout, and/or how long you hold a connection.
3. Keep correct booking behaviour under the allowed concurrency — hang is the failure mode.
""",
    "Fix pool exhaustion — fail fast or succeed; never hang forever.",
    "Pool size and checkout timeouts so opening-day load does not hang.",
    [
        "Raise pool size within the ticket budget; set a checkout timeout.",
        "Do not hold a connection across sleeps or external I/O.",
        "Submit fires concurrent creates with a short curl max-time — 000 means hang.",
    ],
)

COPY["data-09-two-people-same-seat"] = (
    """**SITUATION:**

Opening day energy is already leaking into staging. Two customers hit **Buy** on the same seat for the same show in the same instant. If both requests commit, ShowSpot double-sells a seat — door chaos and a refund nightmare.

The rule is simple to say and easy to get wrong under concurrency: exactly one winner, one clear **409 Conflict** for the loser. Enforce seat-per-show uniqueness in the database (not only in application memory), and write the booking and its `booking_seats` in one transaction so a crash cannot leave a booking without seats or seats without a booking.

The starter inserts seats without a strong uniqueness guarantee. Fix the repository path Submit hammers with two buyers on one seat.

**YOUR TASK:**

1. Concurrent creates for the same show+seat → exactly one success.
2. The loser gets **409**, not a second confirmed seat and not a silent 200.
3. A crash mid-write must not leave a half-booked seat.
""",
    "One winner per show+seat under concurrency; loser 409.",
    "Unique seat-per-show with transactional booking writes.",
    [
        "UNIQUE on (show_id, seat_id) — e.g. a lock table filled in the same transaction as booking_seats.",
        "Create booking + seats in one transaction; map unique_violation → 409.",
        "Submit books the same seat twice and checks booking_seats count.",
    ],
)

COPY["data-10-charge-once"] = (
    """**SITUATION:**

Payments flake. The mobile client times out, retries, and without protection ShowSpot captures the card twice for one booking — two rows in `payments`, one furious email to support.

**Idempotency** means the same logical charge can be safely retried: the client sends an `Idempotency-Key` header. First success stores the outcome under that key. A retry with the same key and same body replays that outcome and must not insert a second payment. Same key with a different body is a conflict (**409**). No key at all is a client error (**400**).

Wire `POST /bookings/:id/charge` so Submit's missing-key and replay cases behave.

**YOUR TASK:**

1. Require `Idempotency-Key` on charge — missing key → **400**.
2. Same key + same body → replay the first success; still one payment row.
3. Same key + different body → **409**.
""",
    "Idempotent payment capture — retries must not double-charge.",
    "Idempotency-Key on charge; replay or conflict.",
    [
        "Persist idempotency_key (unique) with the payment / response.",
        "Missing header → 400; replay identical retry → same outcome, one row.",
        "Submit charges without a key, then retries with the same key.",
    ],
)

COPY["data-11-hold-expires-mid-payment"] = (
    """**SITUATION:**

ShowSpot lets a customer **hold** a seat for a few minutes while the payment sheet is open. That hold has a deadline (`hold_expires_at`). If payment is slow and the hold expires, another buyer may take the seat. Confirming an expired hold anyway creates an oversell — two people believe they own the same recliner.

On confirm, lock the booking row and check the clock **inside** the transaction. Still valid → confirm and clear the hold. Expired → reject with **409** or **400** and charge nothing. After expiry, a different customer must be able to book that seat.

The starter ignores expiry. Submit creates a one-second hold, waits, then confirms.

**YOUR TASK:**

1. Create holds that store `hold_expires_at` from the requested TTL.
2. Reject confirm after expiry — no confirmed oversell.
3. Once expired, another buyer can take the seat; in-time confirm still succeeds.
""",
    "Expired holds cannot confirm; late payment must not oversell.",
    "Enforce hold TTL inside the confirm transaction.",
    [
        "SELECT … FOR UPDATE the hold; require hold_expires_at > now().",
        "Expired → 409/400 and no confirmed booking steal.",
        "Submit creates a 1s hold, waits, then confirms — expect conflict.",
    ],
)

COPY["data-12-cancel-while-sales-continue"] = (
    """**SITUATION:**

Mid-spike, ops cancels booking `b_cancel` (or the ticket's id) because the customer never showed at the door. The booking must flip to **cancelled**, its seats must free for resale, and the refund path must line up with the captured payment — while the rest of the house keeps selling.

Locking the entire `shows` table would freeze every other seat on that screen. Scope locks to the booking (and seats) you are cancelling. Do status, seat release, and refund work in **one** transaction so you never leave "cancelled" with seats still reserved.

The starter updates status but forgets seats (and may lock too coarsely). Fix `cancel` so Submit can free seats and still book a different seat on the same show.

**YOUR TASK:**

1. Cancel the named booking in one transaction: status, delete/free `booking_seats`, refund as required.
2. Other seats on the same show remain bookable during and after the cancel.
3. The cancelled seats show up as available to a later buyer.
""",
    "Transactional cancel frees seats while other seats on the show still sell.",
    "Cancel without LOCK TABLE shows; free seats in the same txn.",
    [
        "UPDATE booking → DELETE booking_seats → refund in one txn.",
        "Do not LOCK TABLE shows — row locks only.",
        "Submit cancels one booking, checks seats freed, then books another seat.",
    ],
)


def apply() -> None:
    for pack_id, (description, overview, brief, hints) in COPY.items():
        path = PACKS / f"{pack_id}.json"
        if not path.exists():
            print("MISSING", pack_id)
            continue
        data = json.loads(path.read_text())
        data["description"] = description.strip() + "\n"
        ps = data.setdefault("problemStatement", {})
        ps["overview"] = overview
        ps["brief"] = brief
        ps["hints"] = hints
        path.write_text(json.dumps(data, indent=2) + "\n")
        print(f"ok {pack_id:45} desc={len(description)}")


if __name__ == "__main__":
    apply()
