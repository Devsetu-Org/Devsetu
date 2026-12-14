# Software Engineer → Databases blogs curriculum

**Track:** Software Engineer → Databases (`/track/software-engineer/databases`)  
**Source of copy:** `frontend/src/constants/databasesReadings.ts`  
**Figures:** `frontend/src/components/DatabasesReadingAnims.tsx` (animation names prefixed `db-`)  
**Routes:** `/track/software-engineer/databases/read/:slug`  
**Voice / rules:** `.cursor/rules/databases-blogs.mdc` (+ `databases-blogs-generic-scenarios.mdc`)  
**Lab story / packs:** [`SWE_DATABASES_CURRICULUM.md`](../SWE_DATABASES_CURRICULUM.md) · [`SWE_DATABASES_LAB_GUIDE.md`](../SWE_DATABASES_LAB_GUIDE.md)

**Purpose:** Blogs teach **how databases and SQL fit together** — tables, relationships, aggregations, transactions, indexes, and how an API writes to Postgres — in depth, with **neutral** examples (`orders`, `books`, `customers`). They never walk a specific ShowSpot lab, planted filter, or graded query.

**Density rule:** One blog per topic, not one per lab. Each blog clubs **2–4 adjacent** labs and sits on the track right before the first of them. `gatedByChallengeId` = first lab the blog covers (or the next practice lab).

**Flow:** Free-flowing narrative, problem → idea → SQL/DB term. Each section’s last paragraph sets up the next question.

**Figure budget:** **2 animations** per blog (**B0 opener: up to 4**); at most 1 static image later if needed.

**Status:** **B0–B9 shipped.**

---

## What blogs are for

Blogs teach the **integrity of the concept** (why tables relate, why HAVING exists, why a transaction exists).

Blogs are **not** for:

- A specific lab’s planted phone / show id / booking id
- A single assignment checklist or “how to pass this challenge”
- Capstone / opening-day incident write-ups as the blog’s whole job

Those belong in **labs**. `relatedLabs` may link for practice; teaching copy stays concept-first.

---

## Readings overview

| # | Slug | One job | Labs it covers |
| --- | --- | --- | --- |
| **B0** | `what-is-a-database` | Database vs DBMS; **psql client → Postgres server** for Part A labs; SQL; relational table / row / column | db-00 · optional Maple Library (`db-opt-01` / `db-opt-02`, ≤5 entities) · *(setup for Ch1)* |
| **B0b** | `sql-and-psql-basics` | Cheat sheet: SQL keywords before JOIN; psql meta-commands; lab shell basics | db-00 · *(reference for Ch1)* |
| **B1** | `related-tables-and-joins` | Foreign keys; INNER vs LEFT JOIN; orphans; reading across tables | db-01 · db-02 · db-03 · db-04 |
| **B2** | `groups-aggregates-and-having` | GROUP BY, aggregates, HAVING vs WHERE; occupancy / rollup thinking | db-05 · db-06 · db-07 |
| **B3** | `windows-and-readable-sql` | Window functions vs GROUP BY; CTEs for multi-step reports | db-08 · db-09 |
| **B4** | `careful-writes-and-transactions` | Targeted DML; BEGIN/COMMIT/ROLLBACK; all-or-nothing multi-table changes | db-10 · db-11 |
| **B5** | `indexes-plans-and-one-query` | Indexes; EXPLAIN; N+1 → one JOIN; small schema change with defaults | db-12 · db-13 · db-14 · db-15 |
| **B6** | `from-api-to-database` | Request → repository → SQL; connect, migrate, persist; app_meta / ping | data-01 · data-02 |
| **B7** | `constraints-and-consistent-counters` | DB rejects bad writes; map to 409; one transaction for seats + counter | data-03 · data-04 |
| **B8** | `evolve-without-stopping-writes` | Expand/migrate/contract; batched backfill; CONCURRENTLY; pool / fail-fast | data-05 · data-06 · data-07 · data-08 |
| **B9** | `correctness-under-concurrency` | Unique seat; idempotent charge; hold TTL; cancel without locking the house | data-09 · data-10 · data-11 · data-12 |

**No Capstone blog.** Opening-day practice stays in Chapter 6 labs.

**Optional Maple Library modelling** is a Play shelf chapter (**Optional · Design a Data Model**) with two labs (`db-opt-01` Investigation, `db-opt-02` open-ended schema practice). Institute central library / paper ledgers story. Four entities, three one-to-many links, five-entity ceiling. Not a separate blog. B0’s last section points at it.

---

## Interleave (shelf order)

```text
[B0] → [B0b cheat sheet] → db-00 · db-01 · db-02 · db-03 · db-04
         ↳ optional (anytime): db-opt-01 investigate ledgers → db-opt-02 CREATE TABLE
[B1] → (after db-00) before join practice — relatedLabs db-01…04
[B2] → db-05 · db-06 · db-07
[B3] → db-08 · db-09
[B4] → db-10 · db-11
[B5] → db-12 · db-13 · db-14 · db-15
[B6] → data-01 · data-02
[B7] → data-03 · data-04
[B8] → data-05 · data-06 · data-07 · data-08
[B9] → data-09 · data-10 · data-11 · data-12
```

Recommended `DATABASES_READINGS_BEFORE_LABS = [B0, B0b]`.  
`DATABASES_READINGS_AFTER_CHALLENGE` keys (lab **before** the blog’s first covered lab):

| After challenge | Insert readings |
| --- | --- |
| `db-00-orient-in-the-booking-data` | B1 |
| `db-04-left-join-find-orphan-records` | B2 |
| `db-07-group-by-and-having` | B3 |
| `db-09-window-functions-running-total` | B4 |
| `db-11-insert-update-delete-safely` | B5 |
| `db-15-n-plus-one-one-query-instead-of-fifty` | B6 |
| `data-02-model-22-yards` | B7 |
| `data-04-the-score-that-drifted` | B8 |
| `data-08-stop-requests-hanging` | B9 |

Chapter `readingSlug` in `playCatalog`: Ch1 → `what-is-a-database`; Ch2 → B2 slug when shipped; Ch4 → B6; Ch6 → B9 (optional).

---

## Section sketches + figures

Every animation needs a visible teaching asymmetry (bad vs good, before vs after) or a numbered journey. Caption restates it in one sentence.

### B0 — What is a database? *(shipped)*

First-principles opener: database = data on disk · DBMS = server process on a machine · **psql as Part A client** (you → psql → Postgres → files) · SQL on that connection · relational look · light FK tease. (Command lists live in B0b.)

- **Anim `db-app-forgets`** — crash banner; app-RAM chips vanish (gone) vs disk chips stay (kept).
- **Anim `db-dbms-is-software`** — Machine wrapping DBMS (process) over Database (files).
- **Anim `db-table-anatomy`** — labeled grid: table name, columns, primary key highlighted.
- *(psql client explained in copy only — no separate figure.)*

### B0b — SQL and psql basics *(shipped)*

Separate **cheat sheet** (not a concept story): SQL keywords before JOIN · write verbs by name only · psql `\\` meta-commands · lab shell (`psql -f`, answers path). Shelf: after B0, before db-00.

- **Anim `db-sql-sentence`** — SELECT / FROM / WHERE / ORDER BY / LIMIT chips.
- **Anim `db-psql-meta`** — `\\dt` / `\\d` / `\\x` / `\\q` chips.

### B1 — Related tables and joins *(shipped)*

Why we split tables · foreign keys as “pointers” · INNER JOIN (must match) · LEFT JOIN (keep left, NULL on miss) · orphan payments / missing parents · chaining joins.

- **Anim `db-fk-pointer`** — `customer_id` arrow from orders into customers.
- **Anim `db-inner-vs-left`** — INNER drops unmatched; LEFT keeps left with NULL right.

### B2 — Groups, aggregates, and HAVING *(shipped)*

Why rollups · COUNT / SUM · GROUP BY one row per group · HAVING filters groups · WHERE vs HAVING mistake · “above average” as compare-to-subquery / CTE (light).

- **Anim `db-group-collapse`** — many order rows collapse into per-store bars.
- **Anim `db-where-vs-having`** — filter before group (wrong) vs HAVING on the group measure.

### B3 — Windows and readable SQL *(shipped)*

GROUP BY loses detail rows · window keeps rows + running total / rank · PARTITION BY · CTE as named steps for a report.

- **Anim `db-window-vs-group`** — group: one total; window: each row keeps running_count.
- **Anim `db-cte-pipeline`** — WITH step1 → step2 → final SELECT as lit stages.

### B4 — Careful writes and transactions *(shipped)*

UPDATE/DELETE need precise WHERE · multi-step refund · transaction = all commit or all undo · partial update is the bug.

- **Anim `db-where-safety`** — missing WHERE lights every row red vs one targeted row.
- **Anim `db-txn-all-or-nothing`** — four steps succeed together vs mid-fail rolls back to clean.

### B5 — Indexes, plans, and one query *(shipped)*

Seq scan vs index · EXPLAIN as “ask the planner” · N+1 round trips vs one JOIN · ADD COLUMN with default.

- **Anim `db-seq-vs-index`** — walk every row vs jump via phone index.
- **Anim `db-n-plus-one`** — 1+N queries vs one JOIN result.

### B6 — From API to database *(shipped)*

HTTP handler is not persistence · connection · migration as versioned schema · repository writes · `/db/ping` proves reachability.

- **Anim `db-request-to-rows`** — POST /bookings → validate → BEGIN → INSERT → COMMIT.
- **Anim `db-migrate-on-boot`** — empty DB → apply 0001 → tables exist before listen.

### B7 — Constraints and consistent counters *(shipped)*

App checks are not enough · UNIQUE / FK / CHECK · map violation → 409 · denormalized counter must share the booking transaction.

- **Anim `db-constraint-wall`** — bad insert rejected at DB; API returns 409.
- **Anim `db-counter-drift`** — seats and counter diverge vs one txn keeps them equal.

### B8 — Evolve without stopping writes *(shipped)*

Locking rewrite blocks sales · expand / migrate / contract · batched backfill · CREATE INDEX CONCURRENTLY · pool exhaustion hang vs fail-fast.

- **Anim `db-expand-contract`** — add column → dual-write → drop old.
- **Anim `db-pool-hang`** — wait forever vs checkout timeout → 503.

### B9 — Correctness under concurrency *(shipped)*

Two buyers one seat · unique + txn · idempotency key · hold expiry · cancel without LOCK TABLE.

- **Anim `db-two-buyers`** — both 201 (bad) vs one 201 + one 409.
- **Anim `db-idempotent-charge`** — retry doubles payment vs same key replays once.

---

## Implementer checklist (B1+)

1. Read `.cursor/rules/databases-blogs.mdc` + generic-scenarios rule.
2. Copy structure from B0 / HTTP B0–B2 (lede → sections → figure → takeaways → relatedLabs).
3. Add `db-*` animation names to `ReadingFigureAnimation` in `k8sReadings.ts`, implement in `DatabasesReadingAnims.tsx`, merge into `GitReadingAnims` ANIM_MAP, add CSS under `.db-motion` in `styles.css`.
4. Append reading to `databasesReadings.ts`; update AFTER_CHALLENGE map; optional chapter `readingSlug`.
5. Neutral examples only: `orders`, `customers`, `books` — not ShowSpot Galaxy Mall phone numbers.
