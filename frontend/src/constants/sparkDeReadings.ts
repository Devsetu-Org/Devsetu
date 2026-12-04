/** Data Engineer → Spark. Blogs before the labs that practice them (Git-style voice). */

import type { K8sReading, K8sTrackItem } from './k8sReadings';
import { PLAY_DOMAINS } from './playCatalog';

export const SPARK_DE_LABS_PATH = '/track/data-engineer/spark';
export const SPARK_DE_READINGS_BASE = `${SPARK_DE_LABS_PATH}/read`;

export function sparkDeReadingPath(slug: string): string {
  return `${SPARK_DE_READINGS_BASE}/${slug}`;
}

export const SPARK_DE_READINGS: K8sReading[] = [
  // ─── B0 ─────────────────────────────────────────────────────────────
  {
    id: 'why-spark',
    slug: 'why-spark',
    trackId: 'B0',
    eyebrow: '',
    title: 'Why Spark exists: the overnight drop problem',
    showBlogStamp: true,
    gatedByChallengeId: 'l1-filter-valid-sales-rows',
    lede:
      'Before learning any DataFrame APIs, there is a simpler question: why does a data engineer reach for Spark at all? This blog tells that story — the everyday batch problems that made a distributed engine necessary, where Spark came from, and the simple ideas behind how you write jobs on a platform someone else already runs.',
    sections: [
      {
        id: 'the-problem',
        title: 'Why a single machine stops being enough',
        body: [
          'Retail, payments, and logistics teams close a day and land a large file in the lake — often millions of rows. Someone needs a clean table for Finance, a rollup for ops, or a join against a catalog before the morning dashboard refreshes.',
          'A laptop script or a single warehouse query can work at small scale. When the drop grows, that approach hits walls: the job runs out of memory, finishes after the dashboard window, or cannot reuse intermediate results across several passes. **Copying folders of CSVs and renaming them `orders-final-v3` does not fix that.** You need an engine that splits work across machines and still lets you write transforms in a clear, tabular way.',
        ],
        figure: {
          animation: 'spark-de-scale',
          imageAlt:
            'Left: one laptop holding the whole overnight file and failing. Right: three executors each handling a partition in parallel.',
          caption:
            'A single process owns the whole drop; Spark splits partitions across executors.',
          flush: true,
        },
      },
      {
        id: 'before-spark',
        title: 'What came before: MapReduce and the disk tax',
        body: [
          'In the late 2000s, **Hadoop MapReduce** was the default for big batch jobs. It scaled across commodity machines, but every stage boundary wrote to disk. Iterative work (many passes over the same data) paid that cost again and again, and the programming model was a narrow map-then-reduce shape.',
          'Teams wanted something that could keep working data in memory across steps when that helped, support a richer API than two rigid phases, and still run on the same kind of clusters they already had.',
        ],
        bullets: [
          '**MapReduce-style batch** — great at “split the file, process in parallel,” expensive when a job needs many sequential passes and rewrites disk each time.',
          '**A single Python process** — fine for a slice; not a plan for a 100‑million‑row overnight drop with joins and rollups before 7am.',
          '**A warehouse alone** — excellent for SQL on curated tables; often not where raw overnight files land or where you author multi-step transforms before load.',
        ],
        after: [
          'Picture a night when the same cleaned table must feed three reports. If every report restarts from the raw file and spills to disk between steps, the morning window shrinks. An engine that can reuse in-memory results across steps — and express filter, join, and aggregate in one program — fits that night better.',
        ],
      },
      {
        id: 'the-spark',
        title: 'Where Spark started',
        body: [
          'Spark started at UC Berkeley’s AMPLab around **2009** (Matei Zaharia and colleagues), was open-sourced soon after, and entered the Apache incubator in **2013**. The bet was simple: keep working data close when a job needs many passes, support a richer API than two rigid MapReduce phases, and still run on commodity clusters.',
          'What stuck in production was not a slogan about “100× faster.” It was a **unified engine**: batch, interactive SQL, streaming, and libraries on one runtime — with the same core idea of a driver that plans work and executors that run tasks on partitions.',
        ],
        quote:
          'Spark won on reuse and flexibility: keep data close when a job needs many passes, and stop rewriting the world for every new API.',
      },
      {
        id: 'de-vs-platform',
        title: 'You write the job; the platform already runs',
        body: [
          'On this track you are a **data engineer**. The cluster — Masters, Workers, YARN queues, Kubernetes namespaces — is already up. Someone in platform engineering owns that layer.',
          'Your job is the **transform**: read a drop, clean it, join it, roll it up, write a contract the next team can trust. You care about correct rows, sane plans, and finishes inside the window — not about standing up daemons.',
        ],
        figure: {
          animation: 'spark-de-job-vs-platform',
          imageAlt:
            'Your job layer (filter, join, write) submitting to a shared platform that already runs the driver and executors.',
          caption:
            'You author the transform; the platform already runs the workers.',
          flush: true,
        },
        callout: {
          kind: 'idea',
          title: 'Engine vs landlord',
          body: [
            'Spark the **engine** plans and runs tasks. A **cluster manager** (standalone, YARN, Kubernetes) decides where processes get CPU and memory.',
            'Confusing the two is how people “fix Spark” when they actually needed a bigger queue — or blame the platform when the job logic was wrong. This track stays on the job side.',
          ],
        },
      },
      {
        id: 'intentions',
        title: 'What Spark was designed to do (for you)',
        body: [
          'You do not need every API yet. Five ideas make the rest of the track feel logical:',
        ],
        bullets: [
          '**Tables as the unit of work** — you think in rows and columns (DataFrames / Datasets / SQL), not in hand-rolled map and reduce pairs for every step.',
          '**Lazy plans** — you describe transforms; Spark builds a plan and runs it when an action needs a result (write, count, show).',
          '**Partitions and tasks** — data is split; each task handles one partition of one stage so machines work in parallel.',
          '**Reuse when it helps** — cache or checkpoint when several steps need the same intermediate table; otherwise prefer a clear pipeline that reads and writes once.',
          '**One engine, many shapes** — the same runtime serves overnight batch, SQL exploration, and streaming enrichments you will meet later in the track.',
        ],
        callout: {
          kind: 'tip',
          title: 'Why this still matters on a team',
          body: [
            'When Finance needs a clean table by 7am and Analytics needs a rollup from the same night, you are using the same idea Spark was built around: one engine, clear transforms, parallel work.',
            'The morning should not depend on who remembered which laptop still held `orders-final-REALLY.csv`.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'Knowing *why* Spark exists is not enough to write a safe job. Next we define the architecture you will keep in your head for the rest of the track: driver, executors, partitions, stages, and why your code stays lazy until an action runs.',
        ],
      },
    ],
    takeaways: [
      'Overnight drops at scale outgrow a single script or “final” CSV folders — you need parallel transforms with a clear tabular API.',
      'MapReduce scaled but taxed every stage with disk; Spark aimed at in-memory reuse and a richer programming model.',
      'On this track you write the job; the shared platform already runs the workers.',
      'Think in tables, lazy plans, partitions/tasks, and reuse only when several steps need the same intermediate result.',
    ],
    relatedLabs: [
      {
        challengeId: 'l1-filter-valid-sales-rows',
        label: 'Filter valid sales rows',
      },
    ],
  },

  // ─── B1 ─────────────────────────────────────────────────────────────
  {
    id: 'spark-architecture',
    slug: 'spark-architecture',
    trackId: 'B1',
    eyebrow: '',
    title: 'Defining Spark architecture',
    showBlogStamp: true,
    gatedByChallengeId: 'l1-filter-valid-sales-rows',
    lede:
      'Before filter and join APIs, hold the *intent* of Spark’s shape: one brain plans, many workers run on chunks, and nothing runs until an action. This blog opens on that bet, then zooms into the pieces that make it real — from the data engineer’s chair, on a platform that is already running.',
    sections: [
      {
        id: 'map',
        title: 'Why Spark is shaped this way',
        body: [
          'Overnight tables do not fit comfortably on one process. Spark’s architecture is the answer to that: you **describe** the work in lazy lines, one process **plans**, and many workers **run the same step on different chunks** when an action asks for a result. The nouns (driver, executor, partition, stage, …) are just names for that bet — we meet them next.',
        ],
        figure: {
          animation: 'spark-de-pieces-map',
          imageAlt:
            'Spark architecture intent: you describe lazy transforms; an action triggers one brain to plan while many workers chew table chunks in parallel.',
          caption:
            'Intent, not inventory: describe → action → one plan + many workers on chunks.',
          flush: true,
        },
        after: [
          'That is the whole reason the wiring looks the way it does. Next: who the “brain” and the “workers” are, then how chunks, tasks, and stages fit the same story.',
        ],
      },
      {
        id: 'driver',
        title: 'The driver: the brain of your job',
        body: [
          'Think of the **driver** as the project manager for one Spark application. There is **exactly one driver** per application. It does not usually crunch every row of your overnight drop itself. It decides *what* should happen, breaks that into work packages, and watches whether those packages succeed or fail.',
          'When you run a notebook cell or submit a script, you are talking to the driver. The driver holds your **SparkSession** — the handle your code uses to say “read this path,” “filter these rows,” “write that table.” Until an action runs, the driver mostly records your wishes as a plan. When an action runs, the driver turns that plan into real work for the executors.',
          'In plain language, the driver’s day looks like this:',
        ],
        bullets: [
          '**Talks to you** — your Python/Scala/SQL code runs in (or next to) the driver process.',
          '**Builds the plan** — turns DataFrame lines into a DAG of steps (what to read, filter, join, write).',
          '**Asks for workers** — requests executors from the cluster manager (how many, how much memory).',
          '**Schedules tasks** — sends each “do this on that partition” package to an executor that has a free core.',
          '**Tracks progress** — notices finished tasks, retries failed ones, and fails the job if something cannot be recovered.',
        ],
        after: [
          'A useful mental check: if the error mentions `SparkSession`, `Driver`, `OutOfMemoryError` on the driver, or a huge `collect`, you are in driver territory. The driver is powerful but small compared with the whole cluster — do not ask it to hold the entire overnight table in its own memory.',
        ],
        callout: {
          kind: 'idea',
          title: 'Driver ≠ your laptop forever',
          body: [
            'In local experiments the driver might run on your laptop. On a shared platform the driver often runs as its own process in the cluster while you only watch from a notebook or submit UI.',
            'Either way the role is the same: one brain per application. The heavy row-by-row work belongs on executors.',
          ],
        },
      },
      {
        id: 'executors',
        title: 'Executors: the workers that hold and process data',
        body: [
          '**Executors** are the workers. Each executor is a separate process (a JVM) with a fixed budget of **CPU cores** and **memory**. Your application usually gets several executors so many partitions can be processed at the same time.',
          'When the driver says “run this task,” an executor picks it up: read a partition (or a shuffle block), apply the step (filter, map, aggregate piece, …), and either keep the result in memory, spill to its local disk, or send data across the network for a shuffle. Then it asks for the next task.',
          'For a beginner, three things matter most about each executor:',
        ],
        bullets: [
          '**Cores** — how many tasks it can run at once (roughly one task per core, depending on config).',
          '**Memory** — room for the data it is working on, plus cached tables you asked to keep, plus shuffle buffers.',
          '**Local disk** — overflow when memory is tight (spill), and temporary shuffle files.',
        ],
        after: [
          'Executors are temporary for that application. When the job ends, those workers go away (or return to the pool). They are not a permanent database. If you need the answer tomorrow, your job must **write** it somewhere durable (lake table, warehouse) — not leave it only in executor memory.',
          'When an executor dies mid-job (memory pressure, spot node gone, bug), the driver tries to rerun the lost tasks elsewhere. That retry is normal — but if the same stage keeps losing executors, something about memory shape or data skew needs attention. Later blogs teach how to read that in the UI.',
        ],
        figure: {
          animation: 'spark-de-job-vs-platform',
          imageAlt:
            'Your job submitting work to a shared platform that already runs the driver and executors.',
          caption:
            'You write the transform; executors on the shared platform run the tasks. The driver coordinates; it does not replace the workers.',
          flush: true,
        },
      },
      {
        id: 'driver-vs-executor',
        title: 'Driver vs executor: who should do what',
        body: [
          'Beginners often blur these two. Use this split:',
        ],
        table: {
          headers: ['Question', 'Driver', 'Executor'],
          rows: [
            ['How many per application?', 'One', 'Usually many'],
            ['Runs your SparkSession / notebook entrypoint?', 'Yes', 'No'],
            ['Processes most table partitions?', 'No', 'Yes'],
            ['Should hold the full overnight drop in memory?', 'No — dangerous', 'Only in pieces (partitions)'],
            ['Shows up when you `collect()` a huge result?', 'Yes — data lands here', 'Sent the data upward'],
            ['Dies mid-job — what happens?', 'Whole app usually fails', 'Driver retries those tasks elsewhere'],
          ],
        },
        after: [
          'Rule of thumb: **plan and coordinate on the driver; process partitions on executors; persist results with a write.** If your Python loop calls `collect` and then processes rows on the driver, you have left the Spark design on purpose — fine for a tiny sample, wrong for the full drop.',
        ],
      },
      {
        id: 'partitions',
        title: 'Partitions: how data is sliced',
        body: [
          'Spark splits a DataFrame into **partitions** so many executor cores can work at once. A partition is simply “a chunk of rows (and columns) that one task can own for a while.”',
          'Too few partitions and you leave cores idle or build fat tasks. Too many and you pay a scheduling tax on tiny chunks. Later labs practice right-sizing; here the idea is enough: parallelism lives at the partition boundary — and those partitions are what executors chew through.',
        ],
        figure: {
          animation: 'spark-de-scale',
          imageAlt:
            'Single process holding a whole file versus three executors each handling a partition in parallel.',
          caption:
            'One laptop owns the whole drop; Spark splits the drop into partitions so executors work in parallel.',
          flush: true,
        },
      },
      {
        id: 'tasks',
        title: 'Tasks: one partition, one step',
        body: [
          'A **task** is the smallest unit of work the **driver** schedules onto an **executor** core: run this stage’s computation on **one partition**. If a stage has 200 partitions, you get up to 200 tasks for that stage (subject to how many cores the executors offer).',
          'Narrow transforms (filter, select, withColumn) usually stay inside a partition — each task reads its chunk and writes its chunk. Wide transforms need keys to meet, which brings us to shuffle.',
        ],
      },
      {
        id: 'jobs-stages-shuffle',
        title: 'Jobs, stages, and shuffle',
        body: [
          'When an **action** runs, Spark builds a **DAG** of steps and starts a **job**. The job breaks into **stages** wherever a **shuffle** is required — groupBy, join, distinct, and friends. Inside one stage, tasks can run in parallel without another network redistribute.',
          'Reading the Spark UI later means reading this vocabulary: which job, which stage, how many tasks, max vs typical task time. Shuffles are where wall-clock pain and skew usually show up.',
        ],
        figure: {
          animation: 'spark-de-stage-shuffle',
          imageAlt:
            'Two stages linked by a shuffle: map-like work in stage 1, then a shuffle, then aggregate work in stage 2.',
          caption:
            'A job splits into stages at shuffle boundaries. Tasks inside a stage run in parallel on partitions.',
          flush: true,
        },
      },
      {
        id: 'lazy',
        title: 'Transformations vs actions (lazy by design)',
        body: [
          'Most DataFrame lines are **transformations** — they describe a new table but do not run yet (`filter`, `select`, `join`, `groupBy`). Spark records them in a logical plan. An **action** forces execution and materializes a result or a write.',
          'That laziness is why chaining ten transforms is cheap until you call `write` — and why a typo in a column name may only explode at action time. It is also why `collect()` on a huge table is dangerous: you asked the driver to hold the whole answer.',
        ],
        figure: {
          animation: 'spark-de-lazy-action',
          imageAlt:
            'A chain of lazy transforms stacking into a plan, then an action that triggers stages on executors.',
          caption:
            'Transforms build a plan. An action runs it — that is when partitions become tasks on executors.',
          flush: true,
        },
        callout: {
          kind: 'warn',
          title: 'Actions have blast radius',
          body: [
            '`count` and `show` are actions too — useful for debugging, expensive if you spray them through a production job.',
            '`collect` pulls data to the driver. Use it on tiny aggregates or samples, never as “the way I process the overnight drop.”',
          ],
        },
      },
      {
        id: 'cluster-managers',
        title: 'Cluster managers (short version)',
        body: [
          'Standalone, YARN, and Kubernetes are **cluster managers**: they decide where the driver and executors get CPU and memory. They do not change what a partition or a task is.',
          'On this track the manager is already chosen and running. Knowing the word helps when someone says “we are on Kubernetes” (logs, quotas, pods) — but you do not stand up Masters or tune NodeManagers here. Platform engineers own that layer.',
        ],
      },
      {
        id: 'memory-sketch',
        title: 'Memory in one sketch',
        body: [
          'Each executor splits its heap among execution memory (shuffles, joins, sorts), storage memory (cached DataFrames), and user memory. When execution pressure is high, Spark spills to disk; when it cannot, tasks fail.',
          'You do not need every fraction of the unified memory model on day one. Remember the smell: spill bars in the UI, GC thrash, or executors lost to memory pressure mean the plan or the memory shape is wrong — not that you should `collect` less on your laptop.',
        ],
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'You now have the map and the zoom-ins: driver, executors, partitions, tasks, stages, shuffle, and lazy actions. Next: DataFrames as a contract — filter, project, sample, derive, clean, and union overnight drops.',
        ],
      },
    ],
    takeaways: [
      'Start from the cast: driver, executors, partitions, tasks, stages/jobs, shuffle, transforms vs actions, cluster manager.',
      'One application = one driver that plans + executors that run tasks on partitions.',
      'Wide steps shuffle; stages split at shuffle boundaries; a task is per-partition work inside a stage.',
      'Transformations are lazy; actions run the DAG — treat `collect` and stray `count`s as blast-radius choices.',
    ],
    relatedLabs: [
      {
        challengeId: 'l1-filter-valid-sales-rows',
        label: 'Filter valid sales rows',
      },
    ],
  },

  // ─── B2 ─────────────────────────────────────────────────────────────
  {
    id: 'dataframe-transforms',
    slug: 'dataframe-transforms',
    trackId: 'B2',
    eyebrow: '',
    title: 'DataFrame transforms: contract, clean, derive, union',
    showBlogStamp: true,
    gatedByChallengeId: 'l1-filter-valid-sales-rows',
    lede:
      'Most overnight jobs start the same way: read a drop, keep rows that meet the rules, shape the columns the next team promised, derive measures you can defend, handle bad values on purpose, and sometimes stack several same-shaped days into one frame. This post is that whole toolkit — DataFrames as a contract, not a pile of dictionaries.',
    sections: [
      {
        id: 'what-is-df',
        title: 'A DataFrame is a typed table in motion',
        body: [
          'In Spark, a **DataFrame** is a distributed table: named columns, a **schema** (types and nullability), and rows spread across **partitions**. You do not loop row-by-row in Python for the whole file — you declare transforms, and the engine runs them as tasks (as in the architecture blog).',
          'Treat the schema as a **promise** to whoever reads your output. If Finance expects `line_total` as a decimal and `status` as a short string, your job either keeps that promise or breaks their dashboard.',
        ],
      },
      {
        id: 'filter-project',
        title: 'Filter and project without rewriting history',
        body: [
          '**Filter** keeps rows that match a rule (completed orders, a known currency, a non-null SKU). **Project** (`select` / drop) keeps only the columns the contract needs. Neither invents new facts — they decide what survives into the next hop.',
          '“Valid rows” is a business rule written in code. Be explicit: blank discounts, impossible quantities, and cancelled tickets are policy choices, not Spark quirks.',
        ],
        figure: {
          animation: 'spark-de-filter-project',
          imageAlt:
            'Raw rows including cancelled and web tickets; filter keeps completed floor rows; select keeps only contract columns.',
          caption:
            'Filter keeps rows that belong; project ships only the columns the next job promised.',
          flush: true,
        },
        code: {
          language: 'python',
          filename: 'filter_project.py',
          code: `orders = spark.read.parquet(input_path)

# keep only rows the report is allowed to see
floor = orders.filter(
    (F.col("status") == "COMPLETED")
    & F.col("sku").isNotNull()
)

# ship only the columns the next job promised
out = floor.select("order_id", "region_id", "sku", "qty", "unit_price")`,
        },
        after: [
          'Filter early when it shrinks work for later steps — but filter on the **population you mean**. If QA asked for completed in-store tickets, do not sample first and then delete web rows from the sample; you will not know what “10% of the floor” meant.',
        ],
      },
      {
        id: 'sample-qa',
        title: 'Sample for QA, not for “making it fast”',
        body: [
          'A **sample** is a smaller copy of a defined population so a human can inspect it. Replay means: same job, same input file, same seed → same rows. It does **not** mean Monday’s slice appears inside Tuesday’s new drop.',
          'Sampling is not a performance strategy for production aggregates. Shrinking input to “go faster” changes the answer. Use sample when Audit or a teammate needs a handful they can open — after you know which rows belong in the population.',
        ],
        figure: {
          animation: 'spark-de-sample',
          imageAlt:
            'A full floor of ten rows, then a two-row QA sample drawn with a fixed seed.',
          caption:
            'Population first, then a replayable handful — sampling is for QA, not for faking speed.',
          flush: true,
        },
        callout: {
          kind: 'warn',
          title: 'Population first, then the handful',
          body: [
            'If you draw 10% of every raw row and then delete cancelled tickets from that draw, the surviving set is not “10% of completed tickets.”',
            'Define the floor with filter, then sample that floor with a fixed seed so replay is honest.',
          ],
        },
      },
      {
        id: 'rename-select',
        title: 'Rename and select the output contract',
        body: [
          'Downstream jobs break when column names drift (`amt` vs `amount`) or when extra debug columns leak into a curated table. **Rename** and **select** are how you ship exactly the contract — no more, no less.',
          'Prefer one clear name per idea. If the lake says `unit_price` and the warehouse says `price_each`, pick the name the consumer already uses and document it in the job that writes the table.',
        ],
        code: {
          language: 'python',
          filename: 'contract.py',
          code: `curated = (
    floor
    .withColumnRenamed("unit_price", "price_each")
    .select("order_id", "region_id", "sku", "qty", "price_each")
)
curated.write.mode("overwrite").parquet(output_path)`,
        },
      },
      {
        id: 'derive',
        title: 'Derive columns you can defend',
        body: [
          'A **derived column** is a value your job computes from columns already on the row — for example `line_total = qty * price_each * (1 - discount)`. One new column should mean **one clear rule** a teammate can re-read without guessing.',
          'Prefer expressing the rule in DataFrame functions over collecting rows into Python. The engine can push the work into tasks; a laptop loop will not.',
        ],
        figure: {
          animation: 'spark-de-derive',
          imageAlt:
            'qty times price times one minus discount becoming a new line_total column.',
          caption:
            'One derived column should mean one clear rule a teammate can re-read.',
          flush: true,
        },
        code: {
          language: 'python',
          filename: 'derive.py',
          code: `with_total = floor.withColumn(
    "line_total",
    F.round(F.col("qty") * F.col("price_each") * (1 - F.col("discount")), 2),
)`,
        },
        after: [
          'If two tickets are the same sale under padded ids, collapse duplicates **after** you normalize the id — otherwise padded twins survive and your total double-counts.',
        ],
      },
      {
        id: 'missing',
        title: 'Missing and malformed rows are policy',
        body: [
          'Nulls, bad types, and junk strings are not “Spark being weird.” They are decisions: drop the row, fill a default, or quarantine to a side path for humans.',
          'Write the policy in the transform where the next reader can see it. Silent fills (`null → 0`) that change revenue totals belong in a callout to Finance — not as a quiet one-liner.',
        ],
        callout: {
          kind: 'tip',
          title: 'Quarantine vs drop',
          body: [
            'Drop when the row cannot be part of the official total. Quarantine when someone still needs to inspect the bad rows tomorrow.',
            'Either way, count how many rows left the happy path — that number belongs in the job’s logs or a small metrics table.',
          ],
        },
      },
      {
        id: 'union',
        title: 'Union daily drops into one frame',
        body: [
          '**Union** stacks rows from tables that share a compatible schema. Same column names and compatible types — then one frame for a week of nights.',
          'If Monday has an extra column and Tuesday does not, fix the contract upstream or project both sides to the shared set before you union. “Compatible” is a schema conversation, not a hope.',
        ],
        figure: {
          animation: 'spark-de-union',
          imageAlt:
            'Two daily partition boxes stacking into one week frame via unionByName.',
          caption:
            'Compatible schemas stack; drift means project to a shared contract first.',
          flush: true,
        },
        code: {
          language: 'python',
          filename: 'union_days.py',
          code: `day1 = spark.read.parquet(f"{lake}/orders/dt=2026-03-01")
day2 = spark.read.parquet(f"{lake}/orders/dt=2026-03-02")

week = day1.unionByName(day2, allowMissingColumns=False)`,
        },
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'Clean rows and derived measures set up aggregation. Next we group to a grain — distinct checks, multi-metric rollups, and the habits that keep totals trustworthy.',
        ],
      },
    ],
    takeaways: [
      'A DataFrame schema is a promise; filter and project enforce the population and the output contract.',
      'Sample after you define the population; use a seed for replay — never to fake a faster production job.',
      'One derived column = one clear rule; missing rows need an explicit drop / fill / quarantine policy.',
      'Union only after schemas agree; project to a shared contract when daily drops drift.',
    ],
    relatedLabs: [
      {
        challengeId: 'l1-filter-valid-sales-rows',
        label: 'Filter valid sales rows',
      },
      {
        challengeId: 'l1-derive-revenue-column',
        label: 'Derive a revenue column',
      },
      {
        challengeId: 'l1-sample-qa-slice',
        label: 'Sample a QA slice',
      },
    ],
  },

  // ─── B3 ─────────────────────────────────────────────────────────────
  {
    id: 'groupby-and-rollups',
    slug: 'groupby-and-rollups',
    trackId: 'B3',
    eyebrow: '',
    title: 'GroupBy and rollups: one row per key',
    showBlogStamp: true,
    gatedByChallengeId: 'l1-distinct-store-list',
    lede:
      'Dashboards and ops reports rarely want every line ticket. They want one row per region, per payment type, or a stack of subtotals. This post is aggregation as a contract: keys versus measures, distinct as a QA move, and multi-metric rollups you can name out loud.',
    sections: [
      {
        id: 'grain',
        title: 'Grain: keys vs measures',
        body: [
          '**Grain** is “what does one output row mean?” One row per `region_id`, or one row per `region_id` + `payment_type`. **Keys** identify the row; **measures** are the aggregates (`sum`, `count`, `avg`).',
          'Wrong grain is the quiet bug: summing already-summarized rows double-counts, or grouping only by region when the report needed region and channel.',
        ],
        table: {
          headers: ['Idea', 'Example', 'Fails when…'],
          rows: [
            ['Key', '`region_id`', 'You group by the wrong column'],
            ['Measure', '`sum(line_total)`', 'You sum a column that was already a total'],
            ['Grain', 'one row per region', 'A consumer expects region × payment type'],
          ],
        },
        figure: {
          animation: 'spark-de-groupby',
          imageAlt:
            'Detail ticket rows collapsing into one revenue row per region.',
          caption:
            'Agree the grain: many detail rows become one row per key.',
          flush: true,
        },
      },
      {
        id: 'distinct',
        title: 'Distinct and cardinality checks',
        body: [
          '**Distinct** answers “how many unique values?” — how many regions appear tonight, how many SKUs sold. As a QA move it catches empty feeds and surprise spikes before a heavy rollup.',
          'Approximate distinct (`approx_count_distinct`) trades a small error for speed when a dashboard refresh cannot wait on an exact count. Exact vs approximate is a product choice, not a Spark default to ignore.',
        ],
        code: {
          language: 'python',
          filename: 'distinct_qa.py',
          code: `regions = floor.select("region_id").distinct()
n_regions = regions.count()

# dashboard path: approximate when a few percent error is OK
approx = floor.agg(
    F.approx_count_distinct("customer_id").alias("customers_approx")
)`,
        },
      },
      {
        id: 'multi-metric',
        title: 'Multi-metric rollups in one pass',
        body: [
          'One `groupBy` can compute several measures together — sum of revenue, count of tickets, average discount. Prefer one pass over reading the floor three times for three metrics.',
          'Name results so a reader trusts them: `revenue`, `ticket_count`, `avg_discount` beat `sum(line_total)` left as `sum(line_total)`.',
        ],
        code: {
          language: 'python',
          filename: 'rollup.py',
          code: `by_region = (
    floor.groupBy("region_id")
    .agg(
        F.sum("line_total").alias("revenue"),
        F.count("*").alias("ticket_count"),
        F.avg("discount").alias("avg_discount"),
    )
)`,
        },
        callout: {
          kind: 'tip',
          title: 'Filter before you aggregate',
          body: [
            'If cancelled tickets must not appear in revenue, filter them out before `groupBy`. Filtering after the aggregate cannot recover a total that already included them.',
            'Same idea for channels: decide the population first, then roll it up.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'GroupBy collapses many rows into one per key. Windows keep the row grain and add rank or a running total inside a partition — next up.',
        ],
      },
    ],
    takeaways: [
      'Agree the grain first: keys identify the row; measures are the aggregates.',
      'Distinct (and approx distinct) are QA and dashboard tools — know when exactness matters.',
      'Compute several metrics in one `groupBy` pass and give them clear names.',
      'Filter the population before you aggregate; post-filters cannot undo a polluted total.',
    ],
    relatedLabs: [
      {
        challengeId: 'l1-distinct-store-list',
        label: 'Distinct region list',
      },
      {
        challengeId: 'l1-store-contribution-hours',
        label: 'Contribution hours',
      },
      {
        challengeId: 'l1-store-rollup-totals',
        label: 'Rollup totals',
      },
      {
        challengeId: 'l1-store-payment-profile',
        label: 'Payment profile',
      },
      {
        challengeId: 'l1-store-customer-segments',
        label: 'Customer segments',
      },
    ],
  },

  // ─── B4 ─────────────────────────────────────────────────────────────
  {
    id: 'window-functions',
    slug: 'window-functions',
    trackId: 'B4',
    eyebrow: '',
    title: 'Window functions: order inside a partition',
    showBlogStamp: true,
    gatedByChallengeId: 'l1-store-customer-segments',
    lede:
      'Sometimes you need every ticket row to stay, but with a rank or a running total beside it. Window functions do that: they partition rows into groups, order inside each group, and compute without collapsing to one row per key. This post is that mental model — and the grain mistakes that hide inside it.',
    sections: [
      {
        id: 'idea',
        title: 'Partition, order, compute — keep the rows',
        body: [
          'A **window** says: for each row, look at a related set of rows (the **partition**), optionally **order** them, and compute a value (rank, running sum, lag). Unlike `groupBy`, the result still has one row per input row (unless you filter afterward).',
          'Example: rank regions by revenue inside each country, or a running total of `line_total` ordered by event time inside each `region_id`.',
        ],
        figure: {
          animation: 'spark-de-window',
          imageAlt:
            'Two country partitions each showing ranked region rows without collapsing the grain.',
          caption:
            'Windows keep every row and annotate rank inside each partition.',
          flush: true,
        },
        code: {
          language: 'python',
          filename: 'window_rank.py',
          code: `from pyspark.sql.window import Window

w = Window.partitionBy("country").orderBy(F.col("revenue").desc())

ranked = by_region.withColumn("rev_rank", F.rank().over(w))`,
        },
      },
      {
        id: 'running',
        title: 'Running totals and peers',
        body: [
          'Running totals use the same window idea with a frame that grows along the order — “from the start of the partition through this row.” Lag/lead peek at the previous or next row inside the partition.',
          'Say the frame out loud before you code it. If you cannot explain which neighbor rows contribute, the number will surprise you.',
        ],
      },
      {
        id: 'pitfalls',
        title: 'Wrong grain and filter-after-agg',
        body: [
          'Windows do not forgive a confused grain. Ranking on a table that already mixed detail and subtotal rows ranks junk. Filtering “top 3” after a window is fine; filtering away keys **before** you meant to compute a partition-wide total is not.',
          'If you need both a detail grain and a total, compute them deliberately — window for the detail annotation, or a separate aggregate for the total — and do not pretend one ambiguous table is both.',
        ],
        callout: {
          kind: 'warn',
          title: 'Rank is not a substitute for a clear sort key',
          body: [
            'Ties and unstable order produce ranks that change between runs if you omit a deterministic order column.',
            'Include a unique tie-breaker in `orderBy` when replayable ranks matter for QA.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'Aggregates and windows reshape one table. Joins attach another — catalogs, MCC lists, customer dims. Next: enrichment without lying about matches.',
        ],
      },
    ],
    takeaways: [
      'Windows keep row grain: partition → order → compute (rank, running total, lag).',
      'Say the frame out loud; if neighbors are unclear, the measure will be wrong.',
      'Do not mix detail and subtotal rows in the same window input.',
      'Deterministic `orderBy` (with a tie-breaker) keeps ranks replayable.',
    ],
    relatedLabs: [],
  },

  // ─── B5 ─────────────────────────────────────────────────────────────
  {
    id: 'enrich-with-joins',
    slug: 'enrich-with-joins',
    trackId: 'B5',
    eyebrow: '',
    title: 'Enrich with joins: facts meet dimensions',
    showBlogStamp: true,
    gatedByChallengeId: 'l1-enrich-auth-mcc',
    lede:
      'A fact table of events rarely carries every label a report needs. You join a dimension — a catalog, a merchant-category list, a region map — so each fact row picks up names and attributes. This post is inner vs left enrichment and what nulls mean when a key misses.',
    sections: [
      {
        id: 'why-join',
        title: 'Why joins exist in a pipeline',
        body: [
          '**Facts** are events (orders, authorizations). **Dimensions** are lookup tables (SKU catalog, category codes). Enrichment is a product step: the dashboard shows category names, not raw codes.',
          'Keep dimensions small and keyed cleanly. The join key should mean the same thing on both sides — same id space, same trim/case rules.',
        ],
      },
      {
        id: 'inner',
        title: 'Inner join: keep matches only',
        body: [
          'An **inner join** keeps rows where the key exists in both tables. Facts with no dimension match **disappear**. That is correct when “unknown category” must not enter the official report — and dangerous when you meant to keep every fact.',
        ],
        figure: {
          animation: 'spark-de-inner-left',
          imageAlt:
            'Inner join dropping an unmatched SKU versus left join keeping it with a null category.',
          caption:
            'Inner drops misses; left keeps facts and nulls missing dimensions.',
          flush: true,
        },
        code: {
          language: 'python',
          filename: 'inner_enrich.py',
          code: `enriched = facts.join(
    catalog.select("sku", "category_name"),
    on="sku",
    how="inner",
)`,
        },
      },
      {
        id: 'left',
        title: 'Left join: keep every fact',
        body: [
          'A **left join** keeps every fact row. When the dimension has no match, dimension columns are **null**. Null means “no match,” not “zero,” and not “delete me” unless you filter later.',
          'Use left when the fact stream is the source of truth and missing dims are a data-quality signal — then decide whether to quarantine or fill.',
        ],
        callout: {
          kind: 'tip',
          title: 'Count matches after you enrich',
          body: [
            'A quick aggregate of “matched vs null category” tells you if the dimension feed is stale.',
            'Silent inner joins that drop 30% of facts look like a calm dashboard and a wrong total.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'Inner and left cover most enrichments. Next: anti-joins for orphans, self-joins, and chaining several joins without a spaghetti plan.',
        ],
      },
    ],
    takeaways: [
      'Enrichment joins facts to dimensions so reports get labels, not only codes.',
      'Inner join drops non-matches; left join keeps facts and nulls missing dims.',
      'Null after a left join means “no match” — treat it as a quality signal.',
      'Normalize join keys (trim, case, type) on both sides before you blame Spark.',
    ],
    relatedLabs: [
      {
        challengeId: 'l1-enrich-auth-mcc',
        label: 'Enrich authorizations with MCC',
      },
    ],
  },

  // ─── B6 ─────────────────────────────────────────────────────────────
  {
    id: 'anti-self-multi-joins',
    slug: 'anti-self-multi-joins',
    trackId: 'B6',
    eyebrow: '',
    title: 'Anti, self, and multi-way joins',
    showBlogStamp: true,
    gatedByChallengeId: 'l1-enrich-auth-mcc',
    lede:
      'Beyond “attach a catalog,” joins answer integrity questions and multi-table shapes: which facts have no dimension, which rows look like duplicates of themselves, and how to chain several lookups without a plan nobody can read. This post is that next layer.',
    sections: [
      {
        id: 'anti',
        title: 'Anti-join: find orphans',
        body: [
          'An **anti-join** keeps rows in A with **no** match in B — “orders whose SKU is missing from the catalog,” “auths with no MCC row.” It is a QA and integrity tool as much as a transform.',
          'In Spark SQL you often write `LEFT ANTI` (or an equivalent “left join then filter where B key is null” pattern). Name the output so the next human sees “orphans,” not a mystery table.',
        ],
        figure: {
          animation: 'spark-de-anti-join',
          imageAlt:
            'Facts a b c d anti-joined to catalog a c yielding orphans b and d.',
          caption:
            'Anti-join keeps rows with no match — the orphans for QA.',
          flush: true,
        },
        code: {
          language: 'python',
          filename: 'anti.py',
          code: `orphans = facts.join(catalog, on="sku", how="left_anti")`,
        },
      },
      {
        id: 'self',
        title: 'Self-join: the same table twice',
        body: [
          'A **self-join** aliases one table as two — for example pairing each event with a later event on the same customer, or spotting near-duplicate tickets. Alias clearly (`events_a`, `events_b`) and constrain the join so you do not build a cartesian blow-up.',
        ],
      },
      {
        id: 'multi',
        title: 'Multi-way joins without spaghetti',
        body: [
          'Chaining fact → catalog → region map → payment dim is normal. Keep each hop’s keys obvious, project away unused columns early, and avoid joining wide dumps “just in case.”',
          'If the plan is hard to explain in one sentence per hop, split the pipeline into named intermediate tables (even if temporary) so debugging has a foothold.',
        ],
        callout: {
          kind: 'idea',
          title: 'One hop, one sentence',
          body: [
            '“Attach category name by SKU” is a hop. “Attach region manager by region_id” is a hop.',
            'If a single join expression tries to do three hops at once, the next on-call will not find the broken key.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'Correct joins can still finish after the morning window. Next we read a slow stage — skew, salt, and isolate+broadcast — with adaptive execution still off so the lesson stays visible.',
        ],
      },
    ],
    takeaways: [
      'Anti-joins surface orphans — facts with no dimension match.',
      'Self-joins need clear aliases and tight predicates to avoid explosions.',
      'Multi-way pipelines stay debuggable when each hop is one sentence and unused columns drop early.',
      'Integrity joins belong in the job, not only in a one-off notebook.',
    ],
    relatedLabs: [],
  },

  // ─── B7 ─────────────────────────────────────────────────────────────
  {
    id: 'read-a-slow-stage',
    slug: 'read-a-slow-stage',
    trackId: 'B7',
    eyebrow: '',
    title: 'Read a slow stage: skew, salt, isolate',
    showBlogStamp: true,
    gatedByChallengeId: 'l2-store-that-ate-the-shuffle',
    lede:
      'A job can write the right file and still miss the window. The UI shows one stage where a few tasks run forever while others finish instantly. This post is how to read that shape — and two repairs when one key owns the shuffle: salting, or isolating the hot path and broadcasting it.',
    sections: [
      {
        id: 'read-ui',
        title: 'Max task time vs typical task time',
        body: [
          'Open the stage that dominates wall clock. Compare **max task time** to the **median** (or a typical task). When max is many times the typical, you likely have **skew** or a handful of huge partitions — not a cluster that simply needs “more executors” as the first move.',
          'Wall clock is what the morning cares about. A busy cluster with one stuck task still ships late.',
        ],
        figure: {
          animation: 'spark-de-skew',
          imageAlt:
            'Four tasks where three finish quickly and one hot-key task bar stretches the stage.',
          caption:
            'When max task time dwarfs the typical, read skew before adding executors.',
          flush: true,
        },
        callout: {
          kind: 'idea',
          title: 'File right, window wrong',
          body: [
            'Correct output Parquet does not prove the job was healthy. If one task held the stage for an hour, the next larger drop will miss harder.',
            'Fix the stage shape before you celebrate the checksum.',
          ],
        },
      },
      {
        id: 'skew-salt',
        title: 'Skew: one key owns the shuffle',
        body: [
          'In a shuffle join or groupBy, rows with the same key land on the same reducer. If one `region_id` (or customer, or SKU) owns a huge share of rows, **one task** gets an impossible pile.',
          '**Salting** splits that hot key into several synthetic keys (key + bucket), so work spreads across tasks — then you combine results if needed. It is one tool, not the only tool, and it changes how you write the join keys.',
        ],
        figure: {
          animation: 'spark-de-salt',
          imageAlt:
            'One hot region key splitting into four salted keys R9#0 through R9#3.',
          caption:
            'Salting spreads one hot key across several synthetic keys.',
          flush: true,
        },
        flows: [
          {
            title: 'Salt sketch',
            steps: [
              'Spot the hot key in the stage',
              'Explode hot keys into N salted keys',
              'Join/aggregate on salted keys',
              'Drop the salt / re-aggregate to the real key',
            ],
          },
        ],
      },
      {
        id: 'isolate',
        title: 'Isolate the hot path and broadcast',
        body: [
          'When policy forbids salt — or the hot set is a small dimension — **isolate**: process the hot keys on a path that **broadcasts** the small side (or a filtered slice) so you avoid the skewed shuffle partition. Cold keys keep the normal join.',
          'Two paths mean two clear branches and a union of results. Document which keys took the hot path so the next engineer does not “simplify” them back into one skewed join.',
        ],
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'Skew is only one failure mode. Next: executor memory shape, shuffle partition count, and choosing broadcast vs sort-merge when the small side grows.',
        ],
      },
    ],
    takeaways: [
      'Compare max vs typical task time before adding executors.',
      'Skew means one key (or partition) owns too much of a shuffle stage.',
      'Salting spreads a hot key across tasks; it rewrites keys on purpose.',
      'Isolate + broadcast handles a hot path when salt is the wrong policy.',
    ],
    relatedLabs: [
      {
        challengeId: 'l2-store-that-ate-the-shuffle',
        label: 'The key that ate the shuffle',
      },
      {
        challengeId: 'l2-split-the-hot-aisle',
        label: 'Isolate the hot path',
      },
    ],
  },

  // ─── B8 ─────────────────────────────────────────────────────────────
  {
    id: 'memory-shuffle-join-plan',
    slug: 'memory-shuffle-join-plan',
    trackId: 'B8',
    eyebrow: '',
    title: 'Memory, shuffle partitions, and join plans',
    showBlogStamp: true,
    gatedByChallengeId: 'l2-every-cashier-tiny-desk',
    lede:
      'After skew, three knobs still decide whether a correct job finishes kindly: how much heap each executor may use, how many shuffle partitions you ask for, and whether a join should broadcast the small side or sort-merge both sides. This post is that toolkit — still with adaptive execution off so you see the choices.',
    sections: [
      {
        id: 'memory',
        title: 'Executor memory shape (not more machines)',
        body: [
          'Executors share heap among execution, storage, and user memory. When the shape is wrong, you see spill to disk, or tasks lost to memory pressure — even though “the cluster has nodes.”',
          'Prefer a lasting memory configuration that fits the box you actually have over hoping an extra executor hides a leaky plan. Measure spill and failed tasks before you scale out.',
        ],
      },
      {
        id: 'shuffle-parts',
        title: 'Shuffle partition count',
        body: [
          '`spark.sql.shuffle.partitions` (and related settings) control how many tasks a shuffle stage fans into. **Too many** on a tiny dataset → scheduling overhead and empty tasks. **Too few** on a large drop → fat tasks and long max times.',
          'Right-size for **this** workload. A default of hundreds of partitions is not a virtue on a quiet QA aggregate.',
        ],
        figure: {
          animation: 'spark-de-shuffle-parts',
          imageAlt:
            'Too many tiny shuffle partitions versus two fat partitions.',
          caption:
            'Right-size shuffle partitions for this workload — both extremes hurt.',
          flush: true,
        },
        callout: {
          kind: 'warn',
          title: 'Do not “fix” partition count with AQE coalesce yet',
          body: [
            'Adaptive execution can change partition counts at runtime. On this chapter we keep AQE off so you learn to read and set the knob yourself.',
            'Later blogs cover what AQE changes — and when coalesce hurts.',
          ],
        },
      },
      {
        id: 'broadcast-smj',
        title: 'Broadcast join vs sort-merge',
        body: [
          'A **broadcast** (map-side) join sends a small table to every executor and avoids shuffling the large fact table by that key. A **sort-merge** join shuffles both sides and merges.',
          'Broadcast wins when the small side truly fits. When the “small” side grows past the broadcast threshold, the plan flips — or worse, a forced broadcast blows memory. Read the physical plan: confirm which join strategy ran, not which one you hoped for.',
        ],
        figure: {
          animation: 'spark-de-broadcast-vs-smj',
          imageAlt:
            'Small dimension fanning out to every executor versus both sides shuffling in a sort-merge join.',
          caption:
            'Broadcast the true small side; sort-merge when both sides are large.',
          flush: true,
        },
        code: {
          language: 'python',
          filename: 'broadcast_hint.py',
          code: `from pyspark.sql.functions import broadcast

out = facts.join(broadcast(dim), on="region_id", how="left")`,
        },
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'You now own the static-plan toolkit. Next chapters cover adaptive query execution, file layout and pruning, then batch and streaming pipeline contracts — outline blogs until those labs land in full.',
        ],
      },
    ],
    takeaways: [
      'Fix executor memory shape and spill before you assume you need more machines.',
      'Shuffle partition count should match data size — both “too many” and “too few” hurt.',
      'Broadcast the true small side; sort-merge when both sides are large.',
      'Believe the physical plan you got, not the hint you meant.',
    ],
    relatedLabs: [
      {
        challengeId: 'l2-every-cashier-tiny-desk',
        label: 'Executor memory shape',
      },
      {
        challengeId: 'l2-two-hundred-tasks-quiet-night',
        label: 'Shuffle partition count',
      },
      {
        challengeId: 'l2-directory-small-until-it-wasnt',
        label: 'Broadcast vs sort-merge',
      },
    ],
  },

  // ─── B9 ─────────────────────────────────────────────────────────────
  {
    id: 'what-aqe-changes',
    slug: 'what-aqe-changes',
    trackId: 'B9',
    eyebrow: '',
    title: 'What AQE changes at runtime',
    showBlogStamp: true,
    gatedByChallengeId: 'l2-directory-small-until-it-wasnt',
    lede:
      'Adaptive Query Execution lets Spark rewrite parts of the plan while the job runs — coalescing partitions, handling skewed joins, picking join strategies from runtime stats. This post is what that means for you as the author of the job: what the engine may change, and what you still own.',
    sections: [
      {
        id: 'static-vs-adaptive',
        title: 'Static plan vs AdaptiveSparkPlan',
        body: [
          'Without AQE, the optimizer picks a plan up front from estimates. With AQE, you will see **AdaptiveSparkPlan** and stages that can change after earlier stages finish and real sizes are known.',
          'That helps when estimates were wrong — and surprises you when a habit you learned with AQE off no longer matches the UI.',
        ],
        figure: {
          animation: 'spark-de-aqe',
          imageAlt:
            'Static plan guessing up front versus AdaptiveSparkPlan rewriting after stage stats.',
          caption:
            'AQE can rewrite from runtime stats — the business contract is still yours.',
          flush: true,
        },
      },
      {
        id: 'still-own',
        title: 'What you still own',
        body: [
          'AQE does not fix wrong grain, bad join keys, or a business filter applied too late. It can reduce pain from uneven partitions and some skew; it cannot invent a correct contract.',
          'Know whether AQE is on in your environment. Debugging a job with AQE on while reading a guide written for AQE off is how people chase ghosts.',
        ],
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'The next blog covers coalesce pitfalls and when adaptive rewrites make parallelism worse — so you can read those plans with intent.',
        ],
      },
    ],
    takeaways: [
      'AQE rewrites parts of the plan using runtime statistics.',
      'Look for AdaptiveSparkPlan and compare with the static habits from Chapter 4.',
      'Correct business logic still sits with you — AQE is not a substitute for grain and keys.',
      'Know on/off for your platform before you debug from a blog or a UI screenshot.',
    ],
    relatedLabs: [],
  },

  // ─── B10 ────────────────────────────────────────────────────────────
  {
    id: 'aqe-coalesce-and-pitfalls',
    slug: 'aqe-coalesce-and-pitfalls',
    trackId: 'B10',
    eyebrow: '',
    title: 'AQE coalesce and other surprises',
    showBlogStamp: true,
    gatedByChallengeId: 'l2-directory-small-until-it-wasnt',
    lede:
      'Adaptive coalesce can turn hundreds of tiny tasks into fewer healthier ones — or smash useful parallelism when the heuristic misreads your stage. This post is how to notice that shape and what to do when AdaptiveSparkPlan is not your friend.',
    sections: [
      {
        id: 'coalesce',
        title: 'When coalesce helps — and when it hurts',
        body: [
          'Coalescing tiny post-shuffle partitions cuts scheduling overhead. Coalescing too aggressively leaves fat tasks and a long max time — the same smell as a bad static partition count, now chosen at runtime.',
          'If wall clock got worse after AQE turned on, compare task counts and sizes before and after the adaptive change.',
        ],
        figure: {
          animation: 'spark-de-coalesce',
          imageAlt:
            'Many tiny partitions coalescing into fewer larger ones.',
          caption:
            'Coalesce can heal tiny tasks or create new fat ones — read the task stats.',
          flush: true,
        },
      },
      {
        id: 'habit',
        title: 'A debugging habit',
        body: [
          'Keep one note per job: AQE on or off, broadcast threshold, and the stage that dominates. When you compare two runs, change one thing at a time.',
        ],
      },
    ],
    takeaways: [
      'AQE coalesce can fix tiny tasks or create new fat ones — read task stats either way.',
      'Regressions after enabling AQE deserve a before/after stage comparison.',
      'Change one knob per experiment when you tune.',
    ],
    relatedLabs: [],
  },

  // ─── B11 ────────────────────────────────────────────────────────────
  {
    id: 'partition-prune',
    slug: 'partition-prune',
    trackId: 'B11',
    eyebrow: '',
    title: 'Partition columns and pruning',
    showBlogStamp: true,
    gatedByChallengeId: 'l2-directory-small-until-it-wasnt',
    lede:
      'How you lay files in the lake decides how much Spark must open. Partition columns — often a date — let queries **prune** whole folders. This post is why layout is part of the job contract, not only a platform detail.',
    sections: [
      {
        id: 'prune',
        title: 'Read less with partition filters',
        body: [
          'If data lives under `.../dt=2026-03-01/`, a filter on `dt` can skip every other day. That is **partition pruning**: the job never opens those files.',
          'Pruning fails when the filter does not match the partition column (wrong name, transformed value, or a buried `or` that forces a full scan).',
        ],
        figure: {
          animation: 'spark-de-prune',
          imageAlt:
            'Three date folders with only dt=03-02 highlighted for read and the others skipped.',
          caption:
            'A partition filter skips whole directories the job never opens.',
          flush: true,
        },
      },
      {
        id: 'choose',
        title: 'Choose partition columns on purpose',
        body: [
          'Partition on columns every heavy reader filters by — usually date. Too many partition columns create a nest of tiny folders (next blog). Too few force wide scans.',
        ],
      },
    ],
    takeaways: [
      'Partition layout is a contract between writers and readers.',
      'Filters on partition columns skip whole directories when they align.',
      'Pick partition keys from real query filters, not from every available column.',
    ],
    relatedLabs: [],
  },

  // ─── B12 ────────────────────────────────────────────────────────────
  {
    id: 'file-size-and-buckets',
    slug: 'file-size-and-buckets',
    trackId: 'B12',
    eyebrow: '',
    title: 'File sizes and bucketed joins',
    showBlogStamp: true,
    gatedByChallengeId: 'l2-directory-small-until-it-wasnt',
    lede:
      'Thousands of tiny files tax the job with open/seek overhead. A few huge files create fat tasks. Bucketed tables can make joins skip a shuffle when both sides share a layout. This post is that file-level craft.',
    sections: [
      {
        id: 'small-large',
        title: 'Small files and fat files',
        body: [
          '**Small files** often come from writing with too much parallelism into a partition. Compact when needed so readers see a sane number of objects.',
          '**Fat files** leave you with too little parallelism on read. Aim for a middle that matches how teams actually query the table.',
        ],
        figure: {
          animation: 'spark-de-small-files',
          imageAlt:
            'A swarm of tiny file chips versus two huge file blocks.',
          caption:
            'Too many small files and too few large files both hurt readers.',
          flush: true,
        },
      },
      {
        id: 'buckets',
        title: 'Bucketed joins (zero shuffle when layout matches)',
        body: [
          '**Bucketing** hash-partitions data into a fixed number of files per table partition on a key. When two tables are bucketed the same way on the join key, Spark can join without reshuffling.',
          'The win only lands when writers kept the contract — same bucket count, same key. A “bucketed” table that nobody maintains is just a rumor in the metastore.',
        ],
      },
    ],
    takeaways: [
      'Too many small files and too few large files both hurt — target a middle for your readers.',
      'Compaction is a writer responsibility when jobs create file storms.',
      'Bucketed joins skip shuffle only when both sides honor the same bucket contract.',
    ],
    relatedLabs: [],
  },

  // ─── B13 ────────────────────────────────────────────────────────────
  {
    id: 'batch-pipeline-contracts',
    slug: 'batch-pipeline-contracts',
    trackId: 'B13',
    eyebrow: '',
    title: 'Batch pipeline contracts',
    showBlogStamp: true,
    gatedByChallengeId: 'l3-interchange-fee-settlement',
    lede:
      'A settlement-style batch job is more than a transform — it is a contract: run tonight, write a deterministic output, and survive a safe rerun if something fails after write. This post is idempotent batch habits from the data engineer’s chair.',
    sections: [
      {
        id: 'settlement',
        title: 'Settlement-style batch',
        body: [
          'Overnight settlement and fee pipelines read a closed day’s events, apply rules, and write a table Finance will book. Late or double writes are incidents, not footnotes.',
          'Prefer clear input partitions (`dt=…`), explicit output paths, and a write mode you can defend on rerun — often overwrite of that partition, not append stacked on a partial success.',
        ],
      },
      {
        id: 'idempotent',
        title: 'Idempotent partition overwrite',
        body: [
          '**Idempotent** means running the job twice for the same input partition leaves the same result. Partition overwrite on `dt` is a common pattern: the second run replaces the first’s output for that day.',
          'Document the contract in the job README your teammates actually read — path layout, partition column, and who is allowed to backfill.',
        ],
        figure: {
          animation: 'spark-de-idempotent',
          imageAlt:
            'First run writing dt=03-02 then a rerun overwriting the same partition.',
          caption:
            'Idempotent partition overwrite makes retry boring — the goal.',
          flush: true,
        },
        callout: {
          kind: 'tip',
          title: 'Rerun is a feature',
          body: [
            'Design for the on-call who must rerun Tuesday after a bad deploy. If append-only leaves duplicates on retry, Tuesday’s books are wrong twice.',
            'Overwrite-by-partition (or an equivalent merge strategy) makes retry boring — which is the goal.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'Batch closes a day. Streaming keeps a job alive across events — enrichment, watermarks, and late data next.',
        ],
      },
    ],
    takeaways: [
      'Settlement jobs are contracts with Finance-shaped blast radius.',
      'Prefer partition-scoped writes you can safely rerun.',
      'Idempotent overwrite beats hopeful append after a partial failure.',
      'Write the path and backfill rules down where on-call will find them.',
    ],
    relatedLabs: [
      {
        challengeId: 'l3-interchange-fee-settlement',
        label: 'Interchange fee settlement',
      },
    ],
  },

  // ─── B14 ────────────────────────────────────────────────────────────
  {
    id: 'streaming-enrich-and-late-data',
    slug: 'streaming-enrich-and-late-data',
    trackId: 'B14',
    eyebrow: '',
    title: 'Streaming enrich and late data',
    showBlogStamp: true,
    gatedByChallengeId: 'l3-click-attribution-stream-join',
    lede:
      'Streaming jobs stay up: events arrive, you enrich them against a static or slowly changing table, and you decide what “late” means. This post is the data engineer’s view of stream–static joins, watermarks, and output modes — not how to run the cluster underneath.',
    sections: [
      {
        id: 'stream-static',
        title: 'Stream–static enrichment',
        body: [
          'A common pattern: a stream of clicks or auths joined to a **static** (or periodically refreshed) dimension. The stream never sleeps; the dimension must be available to executors without turning every event into a shuffle storm.',
          'Know how often the dimension refreshes and what happens to events that arrive while it is stale.',
        ],
      },
      {
        id: 'watermark',
        title: 'Watermarks and late data',
        body: [
          'A **watermark** is how far behind event time the engine is willing to wait before closing a window. Events later than that policy are **late** — dropped, side-output, or handled by a special path depending on the API and mode.',
          'Say the lateness policy in product language (“we wait 10 minutes for delayed clicks”) before you tune the watermark number.',
        ],
        figure: {
          animation: 'spark-de-watermark',
          imageAlt:
            'Event chips on a timeline with one late event and a watermark policy band.',
          caption:
            'Watermark encodes how long you wait before late data is out of policy.',
          flush: true,
        },
      },
      {
        id: 'checkpoint',
        title: 'Checkpoints and output modes',
        body: [
          '**Checkpoints** let a streaming query recover consistently after a restart. **Output modes** (append, update, complete) decide which result rows are emitted as the query progresses.',
          'From the DE chair: treat checkpoint location and output mode as part of the pipeline contract — losing the checkpoint or flipping the mode mid-flight is an incident.',
        ],
      },
    ],
    takeaways: [
      'Stream–static enrichment needs a clear refresh story for the dimension.',
      'Watermarks encode a lateness policy — product first, number second.',
      'Checkpoints and output modes are contracts; changing them casually breaks recovery.',
      'This track stays on job semantics; platform ops for the streaming runtime live elsewhere.',
    ],
    relatedLabs: [
      {
        challengeId: 'l3-click-attribution-stream-join',
        label: 'Click attribution stream join',
      },
    ],
  },
];

export function getSparkDeReading(slug: string | null | undefined): K8sReading | null {
  if (!slug) return null;
  return SPARK_DE_READINGS.find((r) => r.slug === slug || r.id === slug) ?? null;
}

export function listSparkDeReadings(): K8sReading[] {
  return SPARK_DE_READINGS;
}

/** Readings inserted at the start of the DE Spark track (before the first lab). */
const SPARK_DE_READINGS_BEFORE_LABS = [
  'why-spark',
  'spark-architecture',
  'dataframe-transforms',
] as const;

/** Readings inserted immediately after a given challenge id. */
const SPARK_DE_READINGS_AFTER_CHALLENGE: Record<string, string[]> = {
  'l1-sample-qa-slice': ['groupby-and-rollups'],
  'l1-store-customer-segments': ['window-functions', 'enrich-with-joins'],
  'l1-enrich-auth-mcc': ['anti-self-multi-joins', 'read-a-slow-stage'],
  'l2-split-the-hot-aisle': ['memory-shuffle-join-plan'],
  'l2-directory-small-until-it-wasnt': [
    'what-aqe-changes',
    'aqe-coalesce-and-pitfalls',
    'partition-prune',
    'file-size-and-buckets',
    'batch-pipeline-contracts',
  ],
  'l3-interchange-fee-settlement': ['streaming-enrich-and-late-data'],
};

/** Ordered mixed roadmap for Data Engineer → Spark: readings + challenges. */
export function listSparkDeTrackItems(): K8sTrackItem[] {
  const panel = PLAY_DOMAINS.find((d) => d.id === 'data-engineer')?.panels.find(
    (p) => p.id === 'spark',
  );
  const challengeIds = panel?.challengeIds ?? [];
  const items: K8sTrackItem[] = [];

  for (const readingId of SPARK_DE_READINGS_BEFORE_LABS) {
    items.push({
      type: 'reading',
      id: `reading:${readingId}`,
      readingId,
    });
  }

  for (const challengeId of challengeIds) {
    items.push({ type: 'challenge', id: `challenge:${challengeId}`, challengeId });
    for (const readingId of SPARK_DE_READINGS_AFTER_CHALLENGE[challengeId] ?? []) {
      items.push({
        type: 'reading',
        id: `reading:${readingId}`,
        readingId,
      });
    }
  }

  return items;
}
