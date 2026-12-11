/** Databases readings B1–B3. Imported by databasesReadings.ts */

import type { K8sReading } from './k8sReadings';

export const DATABASES_READINGS_B1_B3: K8sReading[] = [
  {
    id: 'related-tables-and-joins',
    slug: 'related-tables-and-joins',
    trackId: 'B1',
    eyebrow: '',
    title: 'Related tables and joins',
    showBlogStamp: true,
    gatedByChallengeId: 'db-01-your-first-select',
    lede:
      'One table of ids is tidy — and useless by itself when support asks for a name. This post shows why we split data across tables, how a foreign key points at another row, and how INNER and LEFT joins turn those pointers into answers (including finding rows that point nowhere).',
    sections: [
      {
        id: 'why-split',
        title: 'Why we split across tables',
        body: [
          'If every order copied the customer’s full name and email, a typo fix would mean updating dozens of order rows — and missing one would leave stale data forever. Relational design keeps each fact in **one** place: customers in `customers`, orders in `orders`.',
          'The cost is a small **link**: the order stores a `customer_id` instead of the whole customer. That link is a **foreign key** — a value that is meant to match another table’s **primary key**.',
        ],
        callout: {
          kind: 'idea',
          title: 'Pointer, not a copy',
          body: [
            'A foreign key is an address, not a duplicate of the other row. Change the customer once; every order that points at them stays correct.',
            'The database can enforce that the address exists (a foreign-key constraint). Even before you add that rule, your queries still need to follow the pointer.',
          ],
        },
        figure: {
          animation: 'db-fk-pointer',
          animate: true,
          imageAlt:
            'An orders row with customer_id 7; an arrow lights toward a customers row whose id is 7, showing name and email.',
          caption:
            'customer_id on the order points at id on the customer — one fact, one home.',
          flush: true,
        },
      },
      {
        id: 'inner-join',
        title: 'INNER JOIN: keep only matching pairs',
        body: [
          'A **join** asks the database to walk that pointer for you and build one result row from both tables. The everyday form is an **INNER JOIN**: keep a left row only when a matching right row exists.',
          'In English: “For each order, find the customer with the same id, and give me columns from both.” Orders whose `customer_id` does not match anyone are **dropped** from the result.',
        ],
        code: {
          language: 'sql',
          filename: 'inner.sql',
          code: `SELECT o.id, c.name, o.total_cents
FROM orders o
INNER JOIN customers c ON c.id = o.customer_id
WHERE o.status = 'paid';`,
        },
        after: [
          'The `ON` clause is the meeting rule — here, equal ids. You will also see `JOIN` without the word `INNER`; in common SQL that still means an inner join.',
        ],
      },
      {
        id: 'left-join',
        title: 'LEFT JOIN: keep the left side even when the right is missing',
        body: [
          'Sometimes the interesting rows are the ones **without** a match. Payments that never linked to an order, orders with a broken customer id — those are **orphans**.',
          'A **LEFT JOIN** keeps every row from the left table. When the right side has no match, the right-hand columns come back as **NULL**. Filter with `WHERE right.id IS NULL` and you have the orphan list.',
        ],
        figure: {
          animation: 'db-inner-vs-left',
          animate: true,
          imageAlt:
            'Two panels. INNER JOIN: unmatched payment disappears. LEFT JOIN: unmatched payment stays with NULL order fields.',
          caption:
            'INNER drops loners. LEFT keeps the left table and fills gaps with NULL.',
          flush: true,
        },
        callout: {
          kind: 'warn',
          title: 'NULL is a signal, not a name',
          body: [
            'NULL means “no related row,” not the text `"null"`. Compare with `IS NULL` / `IS NOT NULL`, not `= NULL`.',
            'Picking INNER when you meant LEFT silently hides problems — the orphan never appears, so it never gets fixed.',
          ],
        },
        code: {
          language: 'sql',
          filename: 'orphans.sql',
          code: `SELECT p.id, p.amount_cents, p.order_id
FROM payments p
LEFT JOIN orders o ON o.id = p.order_id
WHERE o.id IS NULL;`,
        },
      },
      {
        id: 'many-tables',
        title: 'Chaining joins for a real answer',
        body: [
          'A door list or an invoice line often needs three or four tables: order → customer, order → items, item → product. You chain joins the same way — each `ON` is one pointer.',
          'Start from the table that defines “one row in the answer,” then join outward. If a step is optional (no items yet), that hop is usually a LEFT JOIN; if the row is meaningless without the link, use INNER.',
        ],
        after: [
          'Next you will stop listing every row and start **rolling them up** — counts, sums, and filters that apply after the group is built.',
        ],
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'You can follow ids on purpose: INNER for required partners, LEFT for “keep me even if they are missing.” Aggregations build on the same joined rows — then collapse them.',
        ],
      },
    ],
    takeaways: [
      'Split tables so each fact has one home; foreign keys are pointers to another table’s primary key.',
      'INNER JOIN keeps only rows that find a match on both sides.',
      'LEFT JOIN keeps every left row; missing right sides show up as NULL — use that to find orphans.',
      'Chain joins from the table that defines your answer row; choose INNER vs LEFT per hop.',
    ],
    relatedLabs: [
      {
        challengeId: 'db-01-your-first-select',
        label: 'Answer a support question across tables',
      },
      {
        challengeId: 'db-02-where-with-multiple-conditions',
        label: 'Print the guest list for a private screening',
      },
      {
        challengeId: 'db-03-join-orders-to-customers',
        label: 'Find rows that point nowhere',
      },
    ],
  },

  {
    id: 'groups-aggregates-and-having',
    slug: 'groups-aggregates-and-having',
    trackId: 'B2',
    eyebrow: '',
    title: 'Groups, aggregates, and HAVING',
    showBlogStamp: true,
    gatedByChallengeId: 'db-05-count-bookings-per-show',
    lede:
      'Detail rows answer “what happened?” Rollups answer “how much, how many, how full?” This post covers collapsing rows with GROUP BY, measuring groups with COUNT and SUM, and filtering those groups with HAVING — plus the classic mistake of using WHERE when you meant HAVING.',
    sections: [
      {
        id: 'why-rollups',
        title: 'Why rollups exist',
        body: [
          'A finance lead does not want every paid order on Monday morning — they want **one number per store per day**. Ops does not want every seat assignment — they want **how full each event is**.',
          'Those answers need **aggregates**: functions that turn many values into one — `COUNT(*)`, `SUM(total_cents)`, `AVG(...)`, `MIN` / `MAX`. Alone, an aggregate over the whole table gives a single grand total. With **GROUP BY**, you get one aggregate **per group**.',
        ],
        figure: {
          animation: 'db-group-collapse',
          animate: true,
          imageAlt:
            'Many order rows for two stores collapse into two summary bars showing count and sum per store.',
          caption:
            'GROUP BY folds matching rows into one summary row per group.',
          flush: true,
        },
      },
      {
        id: 'group-by',
        title: 'GROUP BY: one row per bucket',
        body: [
          'Name the columns that define the bucket — store, day, status — in `GROUP BY`. Every other selected expression must be an aggregate (or functionally dependent on the group keys).',
          'Read a grouped query as: “Split the rows into piles that share these values; for each pile, compute these measures.”',
        ],
        code: {
          language: 'sql',
          filename: 'daily.sql',
          code: `SELECT store_id,
       DATE(created_at) AS day,
       COUNT(*) AS orders,
       SUM(total_cents) AS revenue_cents
FROM orders
WHERE status = 'paid'
GROUP BY store_id, DATE(created_at)
ORDER BY day, store_id;`,
        },
        after: [
          'The `WHERE` here runs **before** grouping: throw away cancelled orders first, then pile up what remains. That timing matters for the next section.',
        ],
      },
      {
        id: 'having',
        title: 'HAVING: filter after the group exists',
        body: [
          'Sometimes the rule is about the **pile**, not the raw row: “only groups with more than ten orders,” “only events under 20% full.” That filter needs the aggregate first — so it belongs in **HAVING**, not WHERE.',
          '**WHERE** cannot see `COUNT(*)` or `SUM(...)` because those do not exist until the group is built. **HAVING** runs after.',
        ],
        figure: {
          animation: 'db-where-vs-having',
          animate: true,
          imageAlt:
            'Bad path: WHERE drops seat rows before counting capacity. Good path: count seats per event, then HAVING keeps under-full groups.',
          caption:
            'WHERE filters rows; HAVING filters groups. Mixing them up changes the math.',
          flush: true,
        },
        callout: {
          kind: 'warn',
          title: 'Wrong filter, confident wrong number',
          body: [
            'Filtering detail rows away before you count capacity can make a busy event look empty — or hide the groups you care about.',
            'Ask: “Is this rule about one row, or about the whole group?” Row → WHERE. Group measure → HAVING.',
          ],
        },
        code: {
          language: 'sql',
          filename: 'having.sql',
          code: `SELECT store_id, COUNT(*) AS orders
FROM orders
WHERE status = 'paid'
GROUP BY store_id
HAVING COUNT(*) >= 10;`,
        },
      },
      {
        id: 'compare-to-average',
        title: 'Comparing a group to everyone else',
        body: [
          '“Customers who spent more than average” needs two ideas: a per-customer total, and the average of those totals. Build the per-customer spend in a subquery or `WITH` (a named subquery), then keep rows above that average.',
          'You do not need the full CTE playbook yet — just know the pattern: **compute the bar once, then compare**. Hard-coding yesterday’s average breaks when the data changes.',
        ],
        after: [
          'Aggregates erase detail. When you need both each row **and** a running total beside it, you need window functions — next.',
        ],
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'You can roll detail into measures and keep only the groups that matter. Windows keep the detail rows while still computing running totals and ranks.',
        ],
      },
    ],
    takeaways: [
      'Aggregates turn many values into one measure; GROUP BY makes one measure per bucket.',
      'WHERE filters rows before grouping; HAVING filters groups after aggregates exist.',
      'Put only group keys and aggregates in the SELECT of a grouped query.',
      'Compare to an average by computing that average from the data — not by hard-coding it.',
    ],
    relatedLabs: [
      {
        challengeId: 'db-05-count-bookings-per-show',
        label: 'Count bookings per show',
      },
      {
        challengeId: 'db-06-aggregations-daily-revenue',
        label: 'Flag groups below a threshold',
      },
    ],
  },

  {
    id: 'windows-and-readable-sql',
    slug: 'windows-and-readable-sql',
    trackId: 'B3',
    eyebrow: '',
    title: 'Windows and readable SQL',
    showBlogStamp: true,
    gatedByChallengeId: 'db-08-subquery-orders-above-average',
    lede:
      'GROUP BY collapses rows into summaries. Sometimes you need every detail row — and a running count or rank beside it. This post introduces window functions for that, then CTEs so a multi-step report stays readable instead of nested soup.',
    sections: [
      {
        id: 'group-loses-rows',
        title: 'When GROUP BY is the wrong tool',
        body: [
          'A founders chart of “how sales accumulated through the evening” needs **each** order timestamp on screen, with a cumulative count that grows. `GROUP BY` would squash those orders into one total and throw away the timeline.',
          'A **window function** computes across related rows **without** collapsing them. Each input row stays; new columns ride alongside.',
        ],
        figure: {
          animation: 'db-window-vs-group',
          animate: true,
          imageAlt:
            'Left: GROUP BY yields one total. Right: each order row remains with a running_count 1, 2, 3 beside it.',
          caption:
            'GROUP BY loses detail. A window keeps every row and adds a measure that looks at neighbors.',
          flush: true,
        },
      },
      {
        id: 'window-basics',
        title: 'OVER: the window frame',
        body: [
          'The usual shape is `COUNT(*) OVER (ORDER BY created_at, id)`. `OVER` says “for this function, look at a window of rows.” `ORDER BY` inside the window defines the running order so the count never jumps backward.',
          '`PARTITION BY` splits the window — for example, restart the running total for each store. Without a partition, the whole result set is one window.',
        ],
        code: {
          language: 'sql',
          filename: 'running.sql',
          code: `SELECT created_at,
       id AS order_id,
       COUNT(*) OVER (ORDER BY created_at, id) AS running_count
FROM orders
WHERE status = 'paid'
ORDER BY created_at, id;`,
        },
        callout: {
          kind: 'tip',
          title: 'Stable ties',
          body: [
            'If two rows share a timestamp, add a unique column (like `id`) to the window `ORDER BY` so the running series is deterministic.',
            'Clients and charts hate flicker; graders do too.',
          ],
        },
        after: [
          'Other common windows: `SUM(total_cents) OVER (...)` for running revenue, `RANK() OVER (PARTITION BY store_id ORDER BY revenue DESC)` for top-per-group. Same idea: measure beside the row.',
        ],
      },
      {
        id: 'ctes',
        title: 'CTEs: name the steps',
        body: [
          'A weekly report often needs scoped rows, then revenue, then a refund rate. Nesting all of that in one `FROM` makes the next reader (including you next month) suffer.',
          'A **CTE** — common table expression — is a named subquery introduced with `WITH`. Each name is a step; the final `SELECT` reads those steps like temporary tables.',
        ],
        figure: {
          animation: 'db-cte-pipeline',
          animate: true,
          imageAlt:
            'Three lit stages: scoped orders, per-store totals, final SELECT joining the stages.',
          caption:
            'WITH turns a nested tangle into a left-to-right pipeline of named steps.',
          flush: true,
        },
        code: {
          language: 'sql',
          filename: 'report.sql',
          code: `WITH scoped AS (
  SELECT store_id, status, total_cents
  FROM orders
  WHERE created_at >= '2026-11-01'
)
SELECT store_id,
       SUM(CASE WHEN status = 'paid' THEN total_cents ELSE 0 END) AS revenue_cents
FROM scoped
GROUP BY store_id
ORDER BY revenue_cents DESC;`,
        },
        after: [
          'CTEs do not replace joins or windows — they **stage** them. Use a CTE when a human needs to see the intermediate set; keep a simple query flat when one step is enough.',
        ],
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'You can keep detail with windows and keep long SQL readable with CTEs. The next stretch is changing data safely — precise UPDATE/DELETE and transactions that commit all steps or none.',
        ],
      },
    ],
    takeaways: [
      'Window functions add measures beside each row; GROUP BY collapses rows into summaries.',
      'OVER (ORDER BY …) defines a running frame; PARTITION BY restarts that frame per group.',
      'CTEs (WITH …) name intermediate results so multi-step reports stay readable.',
      'Prefer a CTE when nesting hides the story; keep one-step queries flat.',
    ],
    relatedLabs: [
      {
        challengeId: 'db-08-subquery-orders-above-average',
        label: 'Running totals through an evening',
      },
      {
        challengeId: 'db-09-window-functions-running-total',
        label: 'A multi-step report with CTEs',
      },
    ],
  },
];
