/** Databases readings B4–B9. Imported by databasesReadings.ts */

import type { K8sReading } from './k8sReadings';

export const DATABASES_READINGS_B4_B9: K8sReading[] = [
  {
    id: 'careful-writes-and-transactions',
    slug: 'careful-writes-and-transactions',
    trackId: 'B4',
    eyebrow: '',
    title: 'Careful writes and transactions',
    showBlogStamp: true,
    gatedByChallengeId: 'db-09-cte-readable-complex-query',
    lede:
      'Reading data is forgiving. Changing it is not. This post covers precise UPDATE and DELETE — why a missing WHERE is a catastrophe — and transactions that make several writes succeed together or not at all.',
    sections: [
      {
        id: 'where-is-safety',
        title: 'WHERE is the safety rail',
        body: [
          '`UPDATE` and `DELETE` change stored rows. Without a careful **WHERE**, they change **every** row in the table. That is how a one-line price fix becomes a company-wide outage.',
          'Write the filter first in your head: which primary key, which status, which store. Then type the statement. Prefer updating by `id` when you mean one row.',
        ],
        figure: {
          animation: 'db-where-safety',
          animate: true,
          imageAlt:
            'Left: UPDATE without WHERE turns every price row red. Right: UPDATE … WHERE id = 7 changes only one row.',
          caption:
            'A missing WHERE updates the whole table. Target the rows you mean.',
          flush: true,
        },
        code: {
          language: 'sql',
          filename: 'fix-price.sql',
          code: `-- only this product's price
UPDATE products
SET price_cents = 1999
WHERE id = 7;`,
        },
        callout: {
          kind: 'warn',
          title: 'Practice on a copy',
          body: [
            'Until muscle memory sets in, run a `SELECT` with the same WHERE and check the row count before you UPDATE or DELETE.',
            'In shared environments, one unbounded write is enough to ruin everyone else’s day.',
          ],
        },
      },
      {
        id: 'multi-step',
        title: 'Real fixes touch more than one table',
        body: [
          'A refund is not one UPDATE. You might insert a refund row, mark the payment refunded, mark the order refunded, and free reserved stock. If you stop halfway, money and inventory disagree.',
          'That family of steps needs a **transaction**: a bundle the database treats as one unit.',
        ],
      },
      {
        id: 'transactions',
        title: 'BEGIN, COMMIT, ROLLBACK',
        body: [
          '**BEGIN** (or `START TRANSACTION`) opens the unit. **COMMIT** makes every change durable together. **ROLLBACK** undoes everything since BEGIN — as if the bundle never happened.',
          'Partial success is the bug: a refund row without freed stock, or a cancelled order that still holds inventory. Transactions exist so those states cannot stick.',
        ],
        figure: {
          animation: 'db-txn-all-or-nothing',
          animate: true,
          imageAlt:
            'Happy path: four steps light green then COMMIT. Failure path: step three fails and all steps snap back to clean.',
          caption:
            'All steps commit together — or none of them remain.',
          flush: true,
        },
        code: {
          language: 'sql',
          filename: 'refund.sql',
          code: `BEGIN;
-- insert refund, update payment, update order, free stock…
COMMIT;
-- on error: ROLLBACK;`,
        },
        after: [
          'Engines differ on defaults (auto-commit on/off). The idea does not: either the whole business action landed, or the database looks unchanged.',
        ],
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'You can change rows on purpose and bundle multi-step fixes. Next: make lookups fast with indexes, read the planner with EXPLAIN, and stop paying for N+1 query loops.',
        ],
      },
    ],
    takeaways: [
      'UPDATE/DELETE without a precise WHERE can rewrite the whole table — filter first.',
      'Multi-table business actions need more than one statement.',
      'A transaction commits all steps together or rolls them all back.',
      'Partial updates (refund without freeing stock) are the failure mode transactions prevent.',
    ],
    relatedLabs: [
      {
        challengeId: 'db-09-cte-readable-complex-query',
        label: 'Targeted updates with a tight WHERE',
      },
      {
        challengeId: 'db-10-insert-update-delete-safely',
        label: 'Refund all or nothing',
      },
    ],
  },

  {
    id: 'indexes-plans-and-one-query',
    slug: 'indexes-plans-and-one-query',
    trackId: 'B5',
    eyebrow: '',
    title: 'Indexes, plans, and one query',
    showBlogStamp: true,
    gatedByChallengeId: 'db-11-transactions-transfer-money',
    lede:
      'Correct results can still be too slow. This post covers indexes as shortcuts for lookups, EXPLAIN as asking the planner what it will do, killing N+1 round trips with one join, and adding a column without breaking old rows.',
    sections: [
      {
        id: 'why-index',
        title: 'Why an index exists',
        body: [
          'Without help, finding `WHERE phone = …` means walking many rows — a **sequential scan**. An **index** is a separate structure the database can use to jump toward matching rows, like a book index instead of flipping every page.',
          'Indexes speed reads that filter or join on those columns. They cost space and slightly slower writes — you add them where the hot paths are.',
        ],
        figure: {
          animation: 'db-seq-vs-index',
          animate: true,
          imageAlt:
            'Left: a scan walks every customer row. Right: an index on phone jumps straight to the match.',
          caption:
            'Seq scan walks the table. An index seeks the matching keys.',
          flush: true,
        },
        code: {
          language: 'sql',
          filename: 'index.sql',
          code: `CREATE INDEX idx_customers_phone
ON customers (phone);`,
        },
      },
      {
        id: 'explain',
        title: 'EXPLAIN: ask the planner',
        body: [
          'Guessing is optional. **EXPLAIN** (and `EXPLAIN ANALYZE` where available) shows the plan: seq scan vs index scan, join order, estimated cost.',
          'Read it for the expensive step — “is it reading the whole table?” — then add or adjust an index (or rewrite the query) and EXPLAIN again. Same result rows; cheaper path.',
        ],
        callout: {
          kind: 'tip',
          title: 'Results first, then speed',
          body: [
            'Never “optimize” until the query returns the right rows. A fast wrong answer is still wrong.',
            'After a fix, confirm the result set is unchanged — only the plan should move.',
          ],
        },
      },
      {
        id: 'n-plus-one',
        title: 'N+1: death by a thousand queries',
        body: [
          'A classic app bug: load a list of orders (1 query), then loop and load items for each order (N more). Twenty orders → twenty-one round trips.',
          'Fix it with **one** query that joins orders to items (often a LEFT JOIN so orders with no items still appear). Same data, far fewer trips.',
        ],
        figure: {
          animation: 'db-n-plus-one',
          animate: true,
          imageAlt:
            'Bad: one query plus many per-order queries. Good: a single JOIN returning orders with items.',
          caption:
            'N+1 multiplies round trips. One join brings the same payload home once.',
          flush: true,
        },
      },
      {
        id: 'add-column',
        title: 'Small schema change with a default',
        body: [
          'Product adds a fee field. Old rows must keep working: `ADD COLUMN … NOT NULL DEFAULT 0` (or nullable) so existing reads do not break. Then set non-zero values only where the ticket says.',
          'This is a simple expand. Later blogs cover changing a live schema under traffic without locking writers.',
        ],
        after: [
          'Part A ends here: you can read, aggregate, write carefully, and speed hot paths. Part B puts the same database behind an HTTP API.',
        ],
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'Next: follow a request from the API into SQL — connections, migrations, and persisting a create so a 201 matches what landed in the tables.',
        ],
      },
    ],
    takeaways: [
      'Indexes speed selective filters and joins; they are not free on writes.',
      'EXPLAIN shows whether the planner walks the table or uses an index.',
      'N+1 loops waste round trips — prefer one join (or a fixed small query count).',
      'Add columns with safe defaults so old rows keep working.',
    ],
    relatedLabs: [
      {
        challengeId: 'db-11-transactions-transfer-money',
        label: 'Index a hot lookup column',
      },
      {
        challengeId: 'db-12-add-an-index-speed-up-search',
        label: 'Read the plan and fix the path',
      },
      {
        challengeId: 'db-13-explain-read-the-query-plan',
        label: 'Load related rows in one query',
      },
      {
        challengeId: 'db-14-n-plus-one-one-query-instead-of-fifty',
        label: 'Add a column with a default',
      },
    ],
  },

  {
    id: 'from-api-to-database',
    slug: 'from-api-to-database',
    trackId: 'B6',
    eyebrow: '',
    title: 'From API to database',
    showBlogStamp: true,
    gatedByChallengeId: 'data-01-open-the-connection',
    lede:
      'A 201 from the HTTP handler means nothing if the row never landed. This post connects the request path to persistence: open a connection, apply migrations so tables exist, and write through a repository so success matches durable state.',
    sections: [
      {
        id: 'handler-is-not-storage',
        title: 'The handler is not the database',
        body: [
          'HTTP gives you a method, path, and body. Returning JSON does not store anything. Persistence lives in a **data layer** — often called a repository — that runs SQL (or an ORM) against a real database.',
          'Split responsibilities: validate and shape the HTTP response in the handler; open transactions and issue SQL in the repository.',
        ],
      },
      {
        id: 'connect',
        title: 'Connect with env, not hard-coded laptops',
        body: [
          'Hosts, ports, users, and database names change between laptop, CI, and prod. Read them from environment variables (`PGHOST`, `PGPORT`, `PGUSER`, `PGDATABASE`, or your stack’s equivalents).',
          'A tiny **ping** route that reads a known row (or `SELECT 1`) proves the process can reach the database before you debug business logic.',
        ],
        figure: {
          animation: 'db-request-to-rows',
          animate: true,
          imageAlt:
            'POST /orders → validate → BEGIN → INSERT → COMMIT → 201 JSON.',
          caption:
            'HTTP success should follow a committed write — not replace it.',
          flush: true,
        },
      },
      {
        id: 'migrate',
        title: 'Migrations: schema as versioned code',
        body: [
          'Tables should not appear because someone ran SQL once by hand. A **migration** is a checked-in script (up, sometimes down) applied in order on boot or deploy so every environment gets the same shape.',
          'Apply migrations **before** the server accepts traffic. An empty database becomes a known schema; then handlers can insert safely.',
        ],
        figure: {
          animation: 'db-migrate-on-boot',
          animate: true,
          imageAlt:
            'Empty database → apply 0001_init → tables exist → process listens on a port.',
          caption:
            'Migrate first, then listen — callers should not hit a missing-table error.',
          flush: true,
        },
        callout: {
          kind: 'idea',
          title: 'Same model you already queried',
          body: [
            'Part B usually persists against the schema you learned to read in Part A — customers, orders, payments — not a second invented model.',
            'The new skill is owning the write path, not redesigning the tables for sport.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'You can reach the database and create rows on purpose. Next: let the database reject illegal writes, and keep denormalized counters honest inside one transaction.',
        ],
      },
    ],
    takeaways: [
      'HTTP handlers shape requests/responses; repositories persist.',
      'Connect via environment — prove reachability with a ping.',
      'Versioned migrations create the schema before traffic arrives.',
      'A successful create means committed rows, not only a JSON body.',
    ],
    relatedLabs: [
      {
        challengeId: 'data-01-open-the-connection',
        label: 'Connect, migrate, ping, persist',
      },
      {
        challengeId: 'data-02-model-22-yards',
        label: 'Encode the schema as a migration',
      },
    ],
  },

  {
    id: 'constraints-and-consistent-counters',
    slug: 'constraints-and-consistent-counters',
    trackId: 'B7',
    eyebrow: '',
    title: 'Constraints and consistent counters',
    showBlogStamp: true,
    gatedByChallengeId: 'data-03-let-the-database-say-no',
    lede:
      'Application checks are easy to forget on a second code path. This post puts rules in the database — uniqueness, foreign keys, checks — maps violations to conflict responses, and keeps denormalized counters in the same transaction as the detail rows.',
    sections: [
      {
        id: 'db-as-last-line',
        title: 'The database as the last line of defence',
        body: [
          'Handlers can validate. So can the next intern’s script. **Constraints** (UNIQUE, FOREIGN KEY, CHECK) reject bad writes even when application code forgets.',
          'When a constraint fires, the write fails. The API should translate that into a clear **409 Conflict** (or 400) — not a 500 stack trace and not a half-written order.',
        ],
        figure: {
          animation: 'db-constraint-wall',
          animate: true,
          imageAlt:
            'Bad INSERT hits a UNIQUE wall; API returns 409. Valid INSERT commits.',
          caption:
            'Constraints reject illegal rows; the API maps that to a conflict status.',
          flush: true,
        },
      },
      {
        id: 'counters',
        title: 'Denormalized counters drift',
        body: [
          'Teams cache “items sold” or “seats taken” on a parent row for fast dashboards. If you insert detail rows in one statement and bump the counter in another connection, a crash leaves them unequal.',
          'Update the counter in the **same transaction** as the detail inserts. Commit once — both change — or roll back once — neither does.',
        ],
        figure: {
          animation: 'db-counter-drift',
          animate: true,
          imageAlt:
            'Bad: seats table says 3, counter says 5. Good: one transaction keeps them equal.',
          caption:
            'Detail rows and the cached counter must commit together.',
          flush: true,
        },
        callout: {
          kind: 'warn',
          title: 'Trust but verify',
          body: [
            'Ops may trust the counter; finance may trust the detail table. When they disagree, everyone loses time.',
            'Design the write path so disagreement cannot commit.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'Illegal writes bounce; counters stay honest. Next: change schema and data while traffic continues — expand/migrate/contract, batched backfills, non-blocking indexes, and pools that fail fast.',
        ],
      },
    ],
    takeaways: [
      'Constraints enforce rules even when application code misses them.',
      'Map constraint violations to clear HTTP conflicts, not opaque 500s.',
      'Denormalized counters must update in the same transaction as detail rows.',
      'Drift between counter and details is a write-path design bug.',
    ],
    relatedLabs: [
      {
        challengeId: 'data-03-let-the-database-say-no',
        label: 'Reject bad writes with constraints',
      },
      {
        challengeId: 'data-04-the-score-that-drifted',
        label: 'Keep a counter in step with details',
      },
    ],
  },

  {
    id: 'evolve-without-stopping-writes',
    slug: 'evolve-without-stopping-writes',
    trackId: 'B8',
    eyebrow: '',
    title: 'Evolve without stopping writes',
    showBlogStamp: true,
    gatedByChallengeId: 'data-05-move-seat-categories',
    lede:
      'A locking rewrite during peak traffic looks like an outage. This post covers expand → migrate → contract for schema changes, batched backfills, non-blocking index builds, and connection pools that fail fast instead of hanging forever.',
    sections: [
      {
        id: 'expand-contract',
        title: 'Expand, migrate, contract',
        body: [
          'Renaming a column with one exclusive rewrite blocks writers. The production habit is multi-step: **expand** (add the new shape), **migrate** (backfill / dual-write), **contract** (drop the old shape when nothing reads it).',
          'Each step is small and deployable. Creates and updates keep working through the window.',
        ],
        figure: {
          animation: 'db-expand-contract',
          animate: true,
          imageAlt:
            'Three stages: add category_v2, dual-write both columns, drop the old column.',
          caption:
            'Additive first, delete last — never a single locking rewrite under load.',
          flush: true,
        },
      },
      {
        id: 'backfill-batch',
        title: 'Backfill in batches',
        body: [
          'Filling NULL codes or new columns for millions of rows in one `UPDATE` locks too much for too long. Loop: take a bounded slice, update, repeat until drained.',
          'Live inserts should keep succeeding between batches. End state: every in-scope row has a valid value, uniqueness intact.',
        ],
      },
      {
        id: 'indexes-and-pools',
        title: 'Non-blocking indexes and honest pools',
        body: [
          '`CREATE INDEX CONCURRENTLY` (where supported) builds without blocking writers for the whole operation — and usually cannot run inside a transaction block. Plan the admin path accordingly.',
          'When every request holds a DB connection too long, the **pool** empties and new requests wait forever. Size the pool, set a **checkout timeout**, and return 503 (or similar) instead of hanging past the client’s budget.',
        ],
        figure: {
          animation: 'db-pool-hang',
          animate: true,
          imageAlt:
            'Bad: requests wait forever on an empty pool. Good: checkout timeout returns 503 quickly.',
          caption:
            'Fail fast when the pool is exhausted — hang is worse than a clear error.',
          flush: true,
        },
        callout: {
          kind: 'tip',
          title: 'Postgres is up; the API looks down',
          body: [
            'Pool exhaustion is an application problem that masquerades as a database outage.',
            'Metrics on wait time and checkout failures catch it before customers do.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'You can change shape and data under traffic. Opening day still needs correctness when two buyers race, payments retry, holds expire, and cancels run mid-spike.',
        ],
      },
    ],
    takeaways: [
      'Prefer expand → migrate → contract over one locking rewrite.',
      'Backfill in bounded batches so live writes keep succeeding.',
      'Build hot indexes without blocking writers when the engine allows it.',
      'Pool checkout timeouts beat infinite hangs when connections are scarce.',
    ],
    relatedLabs: [
      {
        challengeId: 'data-05-move-seat-categories',
        label: 'Safe category cutover',
      },
      {
        challengeId: 'data-06-backfill-booking-codes',
        label: 'Batched backfill under load',
      },
      {
        challengeId: 'data-07-index-opening-day-queries',
        label: 'Hot-path indexes',
      },
      {
        challengeId: 'data-08-stop-requests-hanging',
        label: 'Pool timeouts that fail fast',
      },
    ],
  },

  {
    id: 'correctness-under-concurrency',
    slug: 'correctness-under-concurrency',
    trackId: 'B9',
    eyebrow: '',
    title: 'Correctness under concurrency',
    showBlogStamp: true,
    gatedByChallengeId: 'data-09-two-people-same-seat',
    lede:
      'Two requests at the same instant will find every gap in your write path. This post covers one winner per scarce item, idempotent charges, hold expiry, and cancels that free rows without locking the whole house.',
    sections: [
      {
        id: 'one-winner',
        title: 'One winner for the same seat',
        body: [
          'Two buyers click the last seat together. Application memory is not enough — enforce uniqueness in the database (unique pair of event + seat, or equivalent) and write the order and its seat lines in **one transaction**.',
          'One request commits; the other hits a unique violation → **409**. Never leave an order without seats or seats without an order.',
        ],
        figure: {
          animation: 'db-two-buyers',
          animate: true,
          imageAlt:
            'Bad: two 201 responses for one seat. Good: one 201 and one 409.',
          caption:
            'Exactly one success; the loser gets a clear conflict.',
          flush: true,
        },
      },
      {
        id: 'idempotent',
        title: 'Charge once even when clients retry',
        body: [
          'Networks flake; clients retry. Without an **idempotency key**, two identical charge requests create two payments.',
          'Require a key on capture. Same key + same body replays the first outcome. Same key + different body → 409. Missing key → 400. Store the key uniquely with the payment.',
        ],
        figure: {
          animation: 'db-idempotent-charge',
          animate: true,
          imageAlt:
            'Retry without a key inserts two payments. Same Idempotency-Key replays one payment.',
          caption:
            'Idempotency turns retries into replays — not duplicate charges.',
          flush: true,
        },
      },
      {
        id: 'holds-and-cancels',
        title: 'Holds expire; cancels stay narrow',
        body: [
          'A **hold** reserves a seat until `hold_expires_at`. Confirm only if the deadline is still in the future inside a locked transaction. After expiry, another buyer may take the seat — confirming late is an oversell.',
          'Cancelling under load must free seats and align refunds **without** `LOCK TABLE` on the whole event. Row-level locks on the order you cancel keep other seats selling.',
        ],
        callout: {
          kind: 'idea',
          title: 'Scope the lock to the work',
          body: [
            'Lock the rows you are changing. Locking the entire parent table freezes unrelated buyers.',
            'Opening day is mostly about letting safe concurrency through while blocking unsafe double-writes.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What to practice next',
        body: [
          'The concepts end here. The Chapter 6 labs are where concurrent buyers, retries, holds, and cancels prove the write path under pressure.',
        ],
      },
    ],
    takeaways: [
      'Enforce scarce-resource uniqueness in the database; map conflicts to 409.',
      'Idempotency keys make payment retries safe.',
      'Honor hold expiry inside the confirm transaction.',
      'Cancel with row-scoped locks so the rest of the event keeps selling.',
    ],
    relatedLabs: [
      {
        challengeId: 'data-09-two-people-same-seat',
        label: 'One seat, two buyers',
      },
      {
        challengeId: 'data-10-charge-once',
        label: 'Idempotent charge',
      },
      {
        challengeId: 'data-11-hold-expires-mid-payment',
        label: 'Expired holds cannot confirm',
      },
      {
        challengeId: 'data-12-cancel-while-sales-continue',
        label: 'Cancel without freezing the house',
      },
    ],
  },
];
