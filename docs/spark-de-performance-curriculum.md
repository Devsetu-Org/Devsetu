# Data Engineer Spark — Performance labs (review)

Shelf: `frontend/src/constants/playCatalog.ts` → Data Engineer → Spark.  
All rows below are **placeholders** until packs exist. AQE is **off** for Chapter 4; **on** for Chapter 5.

## Chapter 4 — Performance Optimization (AQE off)

Full problem statements + scenarios: [`docs/spark-de-ch4-performance-labs.md`](spark-de-ch4-performance-labs.md).

| # | Story title | Graded fix | Status |
|---|-------------|------------|--------|
| 4.1 | The Store That Ate the Shuffle (`l2-store-that-ate-the-shuffle`) | Salt join; Investigation names hot key | Pack stub (`finalized: false`) — brief open, Start gated |
| 4.2 | Split the Hot Aisle (`l2-split-the-hot-aisle`) | Isolate + broadcast; **reject salt** | Pack stub |
| 4.3 | Every Cashier Has a Tiny Desk (`l2-every-cashier-tiny-desk`) | Memory shape only (≤1g) | Pack stub |
| 4.4 | Two Hundred Tasks for a Quiet Night (`l2-two-hundred-tasks-quiet-night`) | Right-size shuffle partitions | Pack stub |
| 4.5 | The Directory Was Small Until It Wasn’t (`l2-directory-small-until-it-wasnt`) | Broadcast vs SMJ by size | Pack stub |

## Chapter 5 — Adaptive Query Execution (AQE on)

| # | Title | Intent | Graded fix | Status |
|---|--------|--------|------------|--------|
| 5.1 | Same Skewed Join, AQE On | Re-run 4.1-style skew with AQE; see auto skew handling | Job finishes under budget; learner contrasts with manual salt | Placeholder |
| 5.2 | When AQE Coalesce Makes It Worse | Aggressive coalesce hurts parallelism | Disable/tune coalesce (or raise parallelism) so wall clock improves | Placeholder |
| 5.3 | Compare Plan With and Without AQE | Read AdaptiveSparkPlan delta | Written/Investigation comparison; both runs succeed | Placeholder |

## Related (not Chapter 4/5, but perf-adjacent)

| Chapter | Title | Note |
|---------|--------|------|
| 6 | Partition By Date for Pruning | Layout / read cost |
| 6 | Too Many Small Files | Compaction |
| 6 | Too Few Large Files | Read parallelism |
| 6 | Bucket Join: Zero Shuffle | Pre-bucketed join (can defer from 4.x) |

## Capacity (manual)

Ops dashboard: **Spark DE pool** (`spark-de-up` / `wake` / `sleep` / `down`) and **Spark Platform (DE Run / Submit)** (`deploy` / `install` / `status` / `down`), or CLI:

```bash
./deploy/eks/eks-spark-de.sh base && ./deploy/eks/eks-spark-de.sh up
# park: ./deploy/eks/eks-spark-de.sh sleep
```

Pool label/taint: `devlabs.io/pool=spark-de`.
- **Run** → warm managed base `labs-spark-de` (**t4g.small**, `tier=base`), tiny shape (512m driver + 256m executor).
- **Submit** → Karpenter `labs-spark-de-elastic` (**t4g.medium**, `tier=elastic`).
Separate from Platforms `labs-spark` (`pool=spark`) and from `system` (Operator / API / History only).

## Spark Platform on EKS (Run / Submit)

DE `sandboxType: spark-platform` jobs are submitted by the App via the same kubeconfig
as Linux/Git (`SparkApplication` CRs). Pods pin to `spark-de` with `node_tier`
(`base` for Run, `elastic` for Submit). `ensurePoolAwake('spark-de')` keeps capacity
warm. Event logs → `s3a://devlabs-data/spark-events/`. Operator (+ optional History)
must be installed; the Platform HTTP NLB is unused by the App.

```bash
./deploy/eks/eks-spark-platform.sh deploy   # once: images + Operator/History
./deploy/eks/eks-spark-platform.sh status
```

```bash
# Optional History links for learners:
SPARK_HISTORY_UI_URL=http://<history-nlb>:18080
SPARK_NAMESPACE=spark
SPARK_NODE_POOL=spark-de
```
