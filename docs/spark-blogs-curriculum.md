# Data Engineer → Spark blogs curriculum

**Track:** Data Engineer → Spark (`/track/data-engineer/spark`), not Platforms Engineer Spark.  
**Source of copy:** `frontend/src/constants/sparkDeReadings.ts`  
**Routes:** `/track/data-engineer/spark/read/:slug` (reading track id `spark-de`)  
**Voice / rules:** `.cursor/rules/spark-de-blogs.mdc` (+ generic-scenarios companion)

**Density rule:** **B0 — Why Spark**, then **B1 — Architecture** (detailed), then **~2 readings per chapter** from B2 onward. Club related labs under each reading — not one blog per lab.

**Status:** B0–B14 drafted. B1 = architecture. B2 = combined DataFrame transforms (old B1+B2). B3–B8 full for open labs. B9–B14 shorter until Ch5–7 packs fill out.

---

## Readings overview

| Ch | # | Working slug | One job | Labs it unlocks |
|----|---|--------------|---------|-----------------|
| — | **B0** | `why-spark` | Why Spark in the first place | Whole track |
| — | **B1** | `spark-architecture` | Driver, executors, partitions, stages, lazy actions, cluster managers (DE view) | Whole track (**before** DataFrame labs) |
| **1** | **B2** | `dataframe-transforms` | Filter / project / sample / rename + derive / clean / union | filter · derive · sample · *(rename/missing/union)* |
| **2** | **B3** | `groupby-and-rollups` | Grain, distinct, multi-metric rollups | distinct · contribution · rollup · payment · segments |
| **2** | **B4** | `window-functions` | Rank / running total; wrong-grain pitfalls | *(rank)* · *(running total)* |
| **3** | **B5** | `enrich-with-joins` | Fact+dim; inner vs left | enrich · *(left join)* |
| **3** | **B6** | `anti-self-multi-joins` | Anti / self / multi-way | *(anti)* · *(self)* · *(multi-way)* |
| **4** | **B7** | `read-a-slow-stage` | Skew; salt vs isolate+broadcast | salt · isolate+broadcast |
| **4** | **B8** | `memory-shuffle-join-plan` | Memory, shuffle partitions, broadcast vs SMJ | memory · shuffle parts · broadcast/SMJ |
| **5** | **B9** | `what-aqe-changes` | What AQE changes at runtime | *(AQE labs)* |
| **5** | **B10** | `aqe-coalesce-and-pitfalls` | Coalesce pitfalls | *(AQE coalesce)* |
| **6** | **B11** | `partition-prune` | Partition prune | *(partition by date)* |
| **6** | **B12** | `file-size-and-buckets` | File size & buckets | *(small/large/bucket)* |
| **7** | **B13** | `batch-pipeline-contracts` | Batch settlement contracts | interchange settlement |
| **7** | **B14** | `streaming-enrich-and-late-data` | Streaming enrich & late data | click attribution |

---

## Interleave (shelf order)

```text
[B0 why-spark]
[B1 spark-architecture]
[B2 dataframe-transforms] → Ch1 labs (filter · derive · sample · …)
  Ch2: [B3] → …  [B4] → …
  Ch3: [B5] → …  [B6] → …
  Ch4: [B7] → …  [B8] → …
  Ch5–7: [B9]…[B14]
```

---

## Section sketches

### B0 — Why Spark
Why Spark · overnight drops · job vs platform.

### B1 — Defining Spark architecture
High-level map of all components first (driver, executors, cluster manager, partition, task, job/stage/DAG, shuffle, transform vs action) · then zoom-ins: driver/executors · partitions · tasks · jobs/stages/shuffle · lazy · cluster managers · memory.

### B2 — DataFrame transforms (combined former B1+B2)
Schema as promise · filter/project · sample · rename/select · derive · missing policy · union.

### B3–B14
Unchanged chapter pairings (agg, joins, perf, AQE, layout, pipelines).
