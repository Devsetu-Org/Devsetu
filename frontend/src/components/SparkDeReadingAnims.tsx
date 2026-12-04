import React from 'react';
import type { ReadingFigureAnimation } from '../constants/k8sReadings';

/** Data Engineer → Spark blog figures — Git motion language; every figure loops a teachable phase. */

function shell(id: string, animate: boolean, body: React.ReactNode): JSX.Element {
  return (
    <div
      className={`git-motion spark-de-motion spark-de-motion--${id}${animate ? '' : ' git-motion--still'}`}
      aria-hidden
    >
      {body}
    </div>
  );
}

function RowChips({
  rows,
  className,
}: {
  rows: Array<{ label: string; dim?: boolean; hot?: boolean; ghost?: boolean; i?: number }>;
  className?: string;
}): JSX.Element {
  return (
    <div className={`spark-de-rows${className ? ` ${className}` : ''}`}>
      {rows.map((r, idx) => (
        <span
          key={`${r.label}-${idx}`}
          className={`spark-de-row${r.dim ? ' is-dim' : ''}${r.hot ? ' is-hot' : ''}${r.ghost ? ' is-ghost' : ''}`}
          style={{ ['--i' as string]: r.i ?? idx }}
        >
          {r.label}
        </span>
      ))}
    </div>
  );
}

/* —— B0 —— */

function ScaleAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'scale',
    animate,
    <>
      <p className="git-motion-thesis">
        One laptop stalls on a huge drop. Spark <strong>splits the work</strong> across machines.
      </p>
      <div className="git-motion-compare">
        <div className="git-motion-panel git-motion-panel--before gm-phase-before">
          <span className="git-motion-kicker">Single process</span>
          <div className="spark-de-box spark-de-box--solo">
            <strong>Your laptop</strong>
            <em>whole file</em>
            <div className="spark-de-bar is-fat" />
            <small>memory / clock blow up</small>
          </div>
        </div>
        <div className="git-motion-pivot">
          <span className="git-motion-pivot-line" />
          <span className="git-motion-pivot-badge">VS</span>
          <span className="git-motion-pivot-line" />
        </div>
        <div className="git-motion-panel git-motion-panel--after gm-phase-join">
          <span className="git-motion-kicker">Spark job</span>
          <div className="spark-de-execs">
            <div className="spark-de-box" data-i="1">
              <strong>Exec 1</strong>
              <div className="spark-de-bar" />
            </div>
            <div className="spark-de-box" data-i="2">
              <strong>Exec 2</strong>
              <div className="spark-de-bar" />
            </div>
            <div className="spark-de-box" data-i="3">
              <strong>Exec 3</strong>
              <div className="spark-de-bar" />
            </div>
          </div>
          <small className="spark-de-caption">partitions → tasks in parallel</small>
        </div>
      </div>
    </>,
  );
}

function JobVsPlatformAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'job-platform',
    animate,
    <>
      <p className="git-motion-thesis">
        You <strong>write the job</strong>. The platform already runs the workers.
      </p>
      <div className="spark-de-stack">
        <div className="spark-de-layer gm-phase-before" data-layer="job">
          <span className="git-motion-kicker">Your job</span>
          <strong>filter · join · write</strong>
          <em>DataFrame contract</em>
        </div>
        <div className="spark-de-bridge gm-phase-diverge">
          <i />
          <span className="spark-de-token">submit</span>
        </div>
        <div className="spark-de-layer gm-phase-join" data-layer="platform">
          <span className="git-motion-kicker">Shared platform</span>
          <strong>driver · executors</strong>
          <em>already up — not your ops shift</em>
        </div>
      </div>
    </>,
  );
}

function DriverExecutorsAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'driver-exec',
    animate,
    <>
      <p className="git-motion-thesis">
        One <strong>driver</strong> plans. <strong>Executors</strong> run tasks on partitions.
      </p>
      <div className="spark-de-arch">
        <div className="spark-de-box spark-de-box--driver gm-phase-before">
          <span className="git-motion-kicker">Driver</span>
          <strong>SparkSession · plan · schedule</strong>
          <em>one per application</em>
        </div>
        <div className="spark-de-bridge gm-phase-diverge">
          <i />
          <span className="spark-de-token">tasks</span>
        </div>
        <div className="spark-de-execs gm-phase-join">
          <div className="spark-de-box" data-i="1">
            <strong>Exec 1</strong>
            <div className="spark-de-bar" />
            <small>cores · memory</small>
          </div>
          <div className="spark-de-box" data-i="2">
            <strong>Exec 2</strong>
            <div className="spark-de-bar" />
            <small>cores · memory</small>
          </div>
          <div className="spark-de-box" data-i="3">
            <strong>Exec 3</strong>
            <div className="spark-de-bar" />
            <small>cores · memory</small>
          </div>
        </div>
      </div>
    </>,
  );
}

/** B1 opener: intent of the architecture — not the full cast of nouns. */
function PiecesMapAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'pieces-map',
    animate,
    <>
      <p className="git-motion-thesis">
        Spark’s shape is a bet: <strong>plan once</strong>, then <strong>run in pieces</strong> across machines.
      </p>
      <div className="spark-de-intent">
        <div className="spark-de-intent-beat gm-phase-before" data-beat="describe">
          <span className="git-motion-kicker">You describe</span>
          <strong>filter · join · write</strong>
          <em>lazy — nothing runs yet</em>
        </div>
        <div className="spark-de-intent-arrow gm-phase-diverge" aria-hidden>
          <span className="spark-de-token">action</span>
        </div>
        <div className="spark-de-intent-split gm-phase-join">
          <div className="spark-de-intent-beat spark-de-intent-beat--plan" data-beat="plan">
            <span className="git-motion-kicker">One brain</span>
            <strong>builds the plan</strong>
            <em>coordinates · does not chew every row</em>
          </div>
          <div className="spark-de-intent-beat spark-de-intent-beat--run" data-beat="run">
            <span className="git-motion-kicker">Many workers</span>
            <strong>chew the chunks</strong>
            <em>partitions in parallel</em>
            <div className="spark-de-intent-chunks">
              <i />
              <i />
              <i />
              <i />
            </div>
          </div>
        </div>
      </div>
    </>,
  );
}

function StageShuffleAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'stage-shuffle',
    animate,
    <>
      <p className="git-motion-thesis">
        A <strong>job</strong> splits into <strong>stages</strong> at shuffle boundaries.
      </p>
      <div className="spark-de-pipeline">
        <div className="spark-de-step gm-phase-before">
          <span className="git-motion-kicker">Stage 1</span>
          <RowChips
            className="spark-de-rows--stagger"
            rows={[{ label: 'p0' }, { label: 'p1' }, { label: 'p2' }, { label: 'p3' }]}
          />
          <small className="spark-de-caption">map-like · no shuffle yet</small>
        </div>
        <div className="spark-de-arrow gm-phase-diverge">
          shuffle
          <span className="spark-de-token" />
        </div>
        <div className="spark-de-step spark-de-step--out gm-phase-join">
          <span className="git-motion-kicker">Stage 2</span>
          <RowChips
            className="spark-de-rows--pop"
            rows={[{ label: 'kA', hot: true }, { label: 'kB', hot: true }, { label: 'kC', hot: true }]}
          />
          <small className="spark-de-caption">keys colocated · then aggregate</small>
        </div>
      </div>
    </>,
  );
}

function LazyActionAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'lazy-action',
    animate,
    <>
      <p className="git-motion-thesis">
        <strong>Transforms</strong> build a plan. An <strong>action</strong> runs it.
      </p>
      <div className="spark-de-pipeline">
        <div className="spark-de-step gm-phase-before">
          <span className="git-motion-kicker">Lazy chain</span>
          <div className="spark-de-cols spark-de-cols--pop">
            <i>read</i>
            <i>filter</i>
            <i>join</i>
            <i>agg</i>
          </div>
          <small className="spark-de-caption">no work yet</small>
        </div>
        <div className="spark-de-arrow gm-phase-diverge">
          action
          <span className="spark-de-token" />
        </div>
        <div className="spark-de-step spark-de-step--out gm-phase-join">
          <span className="git-motion-kicker">write / count</span>
          <div className="spark-de-plan is-live">DAG → stages → tasks</div>
          <small className="spark-de-caption">executors run now</small>
        </div>
      </div>
    </>,
  );
}

/* —— B1 —— */

function FilterProjectAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'filter-project',
    animate,
    <>
      <p className="git-motion-thesis">
        <strong>Filter</strong> keeps rows. <strong>Project</strong> keeps columns.
      </p>
      <div className="spark-de-pipeline">
        <div className="spark-de-step gm-phase-before" data-step="1">
          <span className="git-motion-kicker">Raw drop</span>
          <RowChips
            className="spark-de-rows--stagger"
            rows={[
              { label: 'ok' },
              { label: 'cancel', dim: true },
              { label: 'ok' },
              { label: 'web', dim: true },
              { label: 'ok' },
            ]}
          />
        </div>
        <div className="spark-de-arrow gm-phase-diverge">
          filter
          <span className="spark-de-token" />
        </div>
        <div className="spark-de-step gm-phase-diverge" data-step="2">
          <span className="git-motion-kicker">Floor</span>
          <RowChips
            className="spark-de-rows--pop"
            rows={[{ label: 'ok', hot: true }, { label: 'ok', hot: true }, { label: 'ok', hot: true }]}
          />
        </div>
        <div className="spark-de-arrow gm-phase-join">
          select
          <span className="spark-de-token" />
        </div>
        <div className="spark-de-step spark-de-step--out gm-phase-join" data-step="3">
          <span className="git-motion-kicker">Contract</span>
          <div className="spark-de-cols spark-de-cols--pop">
            <i>order_id</i>
            <i>sku</i>
            <i>qty</i>
          </div>
        </div>
      </div>
    </>,
  );
}

function SampleAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'sample',
    animate,
    <>
      <p className="git-motion-thesis">
        Define the <strong>population</strong>, then take a <strong>QA handful</strong> — not a fake shrink for speed.
      </p>
      <div className="git-motion-stage--split">
        <div className="spark-de-step gm-phase-before">
          <span className="git-motion-kicker">Floor (all completed)</span>
          <RowChips
            className="spark-de-rows--stagger"
            rows={[
              { label: 'r1' },
              { label: 'r2' },
              { label: 'r3' },
              { label: 'r4' },
              { label: 'r5' },
              { label: 'r6' },
              { label: 'r7' },
              { label: 'r8' },
              { label: 'r9' },
              { label: 'r10' },
            ]}
          />
        </div>
        <div className="spark-de-step spark-de-step--out gm-phase-join">
          <span className="git-motion-kicker">~10% sample · same seed → same rows</span>
          <RowChips
            className="spark-de-rows--pop"
            rows={[{ label: 'r2', hot: true }, { label: 'r7', hot: true }]}
          />
        </div>
      </div>
      <div className="spark-de-cmd-chip">sample(False, 0.1, seed)</div>
    </>,
  );
}

/* —— B2 —— */

function DeriveAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'derive',
    animate,
    <>
      <p className="git-motion-thesis">
        One new column = <strong>one clear rule</strong> the next reader can defend.
      </p>
      <div className="spark-de-derive">
        <div className="spark-de-cols gm-phase-before">
          <i>qty</i>
          <i>×</i>
          <i>price</i>
          <i>×</i>
          <i>(1 − disc)</i>
        </div>
        <div className="spark-de-arrow gm-phase-diverge">
          withColumn
          <span className="spark-de-token" />
        </div>
        <div className="spark-de-cols spark-de-cols--new gm-phase-join">
          <i>qty</i>
          <i>price</i>
          <i className="is-new">line_total</i>
        </div>
      </div>
    </>,
  );
}

function UnionAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'union',
    animate,
    <>
      <p className="git-motion-thesis">
        Same schema, many nights — <strong>stack</strong> into one frame.
      </p>
      <div className="spark-de-union">
        <div className="spark-de-box gm-phase-before" data-i="1">
          <strong>dt=03-01</strong>
          <RowChips rows={[{ label: '…' }, { label: '…' }]} />
        </div>
        <div className="spark-de-box gm-phase-before" data-i="2">
          <strong>dt=03-02</strong>
          <RowChips rows={[{ label: '…' }, { label: '…' }]} />
        </div>
        <div className="spark-de-arrow gm-phase-diverge">
          unionByName
          <span className="spark-de-token" />
        </div>
        <div className="spark-de-box spark-de-box--wide gm-phase-join" data-i="3">
          <strong>week</strong>
          <RowChips
            className="spark-de-rows--pop"
            rows={[{ label: '…' }, { label: '…' }, { label: '…' }, { label: '…' }]}
          />
        </div>
      </div>
    </>,
  );
}

/* —— B3 —— */

function GroupByAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'groupby',
    animate,
    <>
      <p className="git-motion-thesis">
        Many tickets → <strong>one row per key</strong> (the grain).
      </p>
      <div className="git-motion-stage--split">
        <div className="spark-de-step gm-phase-before">
          <span className="git-motion-kicker">Detail</span>
          <RowChips
            className="spark-de-rows--stagger"
            rows={[
              { label: 'R1 · 12' },
              { label: 'R1 · 8' },
              { label: 'R2 · 5' },
              { label: 'R2 · 3' },
              { label: 'R2 · 9' },
            ]}
          />
        </div>
        <div className="spark-de-step spark-de-step--out gm-phase-join">
          <span className="git-motion-kicker">groupBy region</span>
          <RowChips
            className="spark-de-rows--pop"
            rows={[{ label: 'R1 · 20', hot: true }, { label: 'R2 · 17', hot: true }]}
          />
        </div>
      </div>
      <div className="spark-de-cmd-chip">groupBy → sum</div>
    </>,
  );
}

/* —— B4 —— */

function WindowAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'window',
    animate,
    <>
      <p className="git-motion-thesis">
        Window: <strong>keep every row</strong>, add rank / running total inside a partition.
      </p>
      <div className="spark-de-window">
        <div className="spark-de-part gm-phase-before">
          <span className="git-motion-kicker">country = US</span>
          <RowChips
            className="spark-de-rows--rank"
            rows={[
              { label: 'R9 · #1', hot: true },
              { label: 'R3 · #2' },
              { label: 'R1 · #3' },
            ]}
          />
        </div>
        <div className="spark-de-part gm-phase-join">
          <span className="git-motion-kicker">country = UK</span>
          <RowChips
            className="spark-de-rows--rank"
            rows={[
              { label: 'R4 · #1', hot: true },
              { label: 'R2 · #2' },
            ]}
          />
        </div>
      </div>
      <div className="spark-de-cmd-chip">rank().over(partitionBy…)</div>
    </>,
  );
}

/* —— B5 —— */

function InnerLeftAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'inner-left',
    animate,
    <>
      <p className="git-motion-thesis">
        <strong>Inner</strong> drops misses. <strong>Left</strong> keeps facts and nulls the dim.
      </p>
      <div className="git-motion-compare">
        <div className="git-motion-panel gm-phase-before">
          <span className="git-motion-kicker">Inner join</span>
          <RowChips
            rows={[
              { label: 'sku-1 ✓' },
              { label: 'sku-9', ghost: true },
              { label: 'sku-2 ✓' },
            ]}
          />
          <small className="spark-de-caption">orphan gone</small>
        </div>
        <div className="git-motion-pivot">
          <span className="git-motion-pivot-line" />
          <span className="git-motion-pivot-badge">VS</span>
          <span className="git-motion-pivot-line" />
        </div>
        <div className="git-motion-panel gm-phase-join">
          <span className="git-motion-kicker">Left join</span>
          <RowChips
            className="spark-de-rows--pop"
            rows={[
              { label: 'sku-1 ✓' },
              { label: 'sku-9 · null', hot: true },
              { label: 'sku-2 ✓' },
            ]}
          />
          <small className="spark-de-caption">null = no match</small>
        </div>
      </div>
    </>,
  );
}

/* —— B6 —— */

function AntiJoinAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'anti',
    animate,
    <>
      <p className="git-motion-thesis">
        Anti-join: keep facts with <strong>no</strong> dimension match — the orphans.
      </p>
      <div className="spark-de-pipeline">
        <div className="spark-de-step gm-phase-before">
          <span className="git-motion-kicker">Facts</span>
          <RowChips
            className="spark-de-rows--stagger"
            rows={[{ label: 'a' }, { label: 'b' }, { label: 'c' }, { label: 'd' }]}
          />
        </div>
        <div className="spark-de-arrow gm-phase-diverge">
          left_anti
          <span className="spark-de-token" />
        </div>
        <div className="spark-de-step gm-phase-diverge">
          <span className="git-motion-kicker">Catalog has a,c</span>
          <RowChips rows={[{ label: 'a' }, { label: 'c' }]} />
        </div>
        <div className="spark-de-arrow gm-phase-join">→</div>
        <div className="spark-de-step spark-de-step--out gm-phase-join">
          <span className="git-motion-kicker">Orphans</span>
          <RowChips
            className="spark-de-rows--pop"
            rows={[{ label: 'b', hot: true }, { label: 'd', hot: true }]}
          />
        </div>
      </div>
    </>,
  );
}

/* —— B7 —— */

function SkewAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'skew',
    animate,
    <>
      <p className="git-motion-thesis">
        Skew: <strong>one task</strong> owns the stage while others finish.
      </p>
      <div className="spark-de-tasks">
        <div className="spark-de-task gm-phase-before" data-i="1">
          <span>task 1</span>
          <div className="spark-de-bar" />
        </div>
        <div className="spark-de-task gm-phase-before" data-i="2">
          <span>task 2</span>
          <div className="spark-de-bar" />
        </div>
        <div className="spark-de-task is-hot gm-phase-join" data-i="3">
          <span>task 3 · hot key</span>
          <div className="spark-de-bar is-fat spark-de-bar--grow" />
        </div>
        <div className="spark-de-task gm-phase-before" data-i="4">
          <span>task 4</span>
          <div className="spark-de-bar" />
        </div>
      </div>
      <p className="git-motion-footnote">Max task time ≫ typical → read the stage before adding executors.</p>
    </>,
  );
}

function SaltAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'salt',
    animate,
    <>
      <p className="git-motion-thesis">
        Salt splits a hot key into <strong>several synthetic keys</strong> so work spreads.
      </p>
      <div className="git-motion-stage--split">
        <div className="spark-de-step gm-phase-before">
          <span className="git-motion-kicker">Before</span>
          <div className="spark-de-key is-hot">region=R9 · 1M rows</div>
        </div>
        <div className="spark-de-step spark-de-step--out gm-phase-join">
          <span className="git-motion-kicker">After salt</span>
          <div className="spark-de-salt-keys">
            <i>R9#0</i>
            <i>R9#1</i>
            <i>R9#2</i>
            <i>R9#3</i>
          </div>
        </div>
      </div>
      <div className="spark-de-cmd-chip">key + bucket</div>
    </>,
  );
}

/* —— B8 —— */

function BroadcastVsSmjAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'broadcast',
    animate,
    <>
      <p className="git-motion-thesis">
        <strong>Broadcast</strong> the true small side — or <strong>sort-merge</strong> when both are large.
      </p>
      <div className="git-motion-compare">
        <div className="git-motion-panel gm-phase-before">
          <span className="git-motion-kicker">Broadcast</span>
          <div className="spark-de-bcast">
            <div className="spark-de-box spark-de-box--tiny">
              <strong>dim</strong>
            </div>
            <div className="spark-de-bcast-fan">
              <span /><span /><span />
            </div>
            <div className="spark-de-execs spark-de-execs--tight">
              <div className="spark-de-box"><strong>E1</strong></div>
              <div className="spark-de-box"><strong>E2</strong></div>
              <div className="spark-de-box"><strong>E3</strong></div>
            </div>
          </div>
          <small className="spark-de-caption">no big-side shuffle on that key</small>
        </div>
        <div className="git-motion-pivot">
          <span className="git-motion-pivot-line" />
          <span className="git-motion-pivot-badge">VS</span>
          <span className="git-motion-pivot-line" />
        </div>
        <div className="git-motion-panel gm-phase-join">
          <span className="git-motion-kicker">Sort-merge</span>
          <div className="spark-de-smj">
            <div className="spark-de-box"><strong>facts</strong><em>shuffle</em></div>
            <div className="spark-de-box"><strong>dim</strong><em>shuffle</em></div>
          </div>
          <small className="spark-de-caption">both sides reshuffled</small>
        </div>
      </div>
    </>,
  );
}

function ShufflePartsAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'shuffle-parts',
    animate,
    <>
      <p className="git-motion-thesis">
        Shuffle partitions: <strong>too many</strong> tiny tasks or <strong>too few</strong> fat ones.
      </p>
      <div className="git-motion-compare">
        <div className="git-motion-panel gm-phase-before">
          <span className="git-motion-kicker">Too many</span>
          <div className="spark-de-parts spark-de-parts--many">
            {Array.from({ length: 12 }, (_, i) => (
              <i key={i} style={{ ['--i' as string]: i }} />
            ))}
          </div>
          <small className="spark-de-caption">scheduling tax</small>
        </div>
        <div className="git-motion-pivot">
          <span className="git-motion-pivot-line" />
          <span className="git-motion-pivot-badge">VS</span>
          <span className="git-motion-pivot-line" />
        </div>
        <div className="git-motion-panel gm-phase-join">
          <span className="git-motion-kicker">Too few</span>
          <div className="spark-de-parts spark-de-parts--few">
            <i className="is-fat" />
            <i className="is-fat" />
          </div>
          <small className="spark-de-caption">long max task</small>
        </div>
      </div>
    </>,
  );
}

/* —— B9 / B10 —— */

function AqeAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'aqe',
    animate,
    <>
      <p className="git-motion-thesis">
        AQE can <strong>rewrite the plan at runtime</strong> from real sizes — you still own the contract.
      </p>
      <div className="git-motion-stage--split">
        <div className="spark-de-step gm-phase-before">
          <span className="git-motion-kicker">Static plan</span>
          <div className="spark-de-plan">guess → run</div>
        </div>
        <div className="spark-de-step spark-de-step--out gm-phase-join">
          <span className="git-motion-kicker">AdaptiveSparkPlan</span>
          <div className="spark-de-plan is-live">stage → stats → rewrite</div>
        </div>
      </div>
    </>,
  );
}

function CoalesceAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'coalesce',
    animate,
    <>
      <p className="git-motion-thesis">
        Coalesce can heal tiny tasks — or smash useful parallelism into fat ones.
      </p>
      <div className="git-motion-stage--split">
        <div className="spark-de-step gm-phase-before">
          <span className="git-motion-kicker">Before</span>
          <div className="spark-de-parts spark-de-parts--many">
            {Array.from({ length: 10 }, (_, i) => (
              <i key={i} style={{ ['--i' as string]: i }} />
            ))}
          </div>
        </div>
        <div className="spark-de-step spark-de-step--out gm-phase-join">
          <span className="git-motion-kicker">After coalesce</span>
          <div className="spark-de-parts spark-de-parts--few">
            <i /><i /><i />
          </div>
        </div>
      </div>
      <div className="spark-de-cmd-chip">AQE coalesce</div>
    </>,
  );
}

/* —— B11 / B12 —— */

function PruneAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'prune',
    animate,
    <>
      <p className="git-motion-thesis">
        Filter on a <strong>partition column</strong> → skip whole folders.
      </p>
      <div className="spark-de-lake">
        <div className="spark-de-folder is-skip gm-phase-before">
          <strong>dt=03-01</strong>
          <em>skip</em>
        </div>
        <div className="spark-de-folder is-read gm-phase-join" data-i="1">
          <strong>dt=03-02</strong>
          <em>read</em>
        </div>
        <div className="spark-de-folder is-skip gm-phase-before">
          <strong>dt=03-03</strong>
          <em>skip</em>
        </div>
      </div>
      <div className="spark-de-cmd-chip">WHERE dt = &apos;2026-03-02&apos;</div>
    </>,
  );
}

function SmallFilesAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'files',
    animate,
    <>
      <p className="git-motion-thesis">
        <strong>Tiny files</strong> tax opens; <strong>huge files</strong> starve parallelism.
      </p>
      <div className="git-motion-compare">
        <div className="git-motion-panel gm-phase-before">
          <span className="git-motion-kicker">Too many small</span>
          <div className="spark-de-files spark-de-files--tiny">
            {Array.from({ length: 16 }, (_, i) => (
              <i key={i} style={{ ['--i' as string]: i }} />
            ))}
          </div>
        </div>
        <div className="git-motion-pivot">
          <span className="git-motion-pivot-line" />
          <span className="git-motion-pivot-badge">VS</span>
          <span className="git-motion-pivot-line" />
        </div>
        <div className="git-motion-panel gm-phase-join">
          <span className="git-motion-kicker">Too few large</span>
          <div className="spark-de-files spark-de-files--fat">
            <i /><i />
          </div>
        </div>
      </div>
    </>,
  );
}

/* —— B13 / B14 —— */

function IdempotentAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'idempotent',
    animate,
    <>
      <p className="git-motion-thesis">
        Rerun the same day → <strong>same partition result</strong> (overwrite, not stacked append).
      </p>
      <div className="spark-de-pipeline">
        <div className="spark-de-step gm-phase-before" data-step="1">
          <span className="git-motion-kicker">Run 1</span>
          <div className="spark-de-folder is-read">
            <strong>dt=03-02</strong>
            <em>v1</em>
          </div>
        </div>
        <div className="spark-de-arrow gm-phase-diverge">
          rerun
          <span className="spark-de-token" />
        </div>
        <div className="spark-de-step spark-de-step--out gm-phase-join" data-step="2">
          <span className="git-motion-kicker">Run 2 · overwrite</span>
          <div className="spark-de-folder is-read">
            <strong>dt=03-02</strong>
            <em>v1′ (replaced)</em>
          </div>
        </div>
      </div>
    </>,
  );
}

function WatermarkAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'watermark',
    animate,
    <>
      <p className="git-motion-thesis">
        Watermark = how long you wait for <strong>late</strong> events before closing a window.
      </p>
      <div className="spark-de-stream">
        <div className="spark-de-timeline">
          <i data-i="1">e1</i>
          <i data-i="2">e2</i>
          <i data-i="3" className="is-late">
            late
          </i>
          <i data-i="4">e4</i>
        </div>
        <div className="spark-de-wm gm-phase-join">
          <span>watermark</span>
          <em>policy: wait N minutes</em>
        </div>
      </div>
    </>,
  );
}

type AnimComp = (props: { animate: boolean }) => JSX.Element;

/** Plain record (not `as const` Partial) so Vite/HMR always keeps every key on the map. */
export const SPARK_DE_ANIM_MAP: Record<string, AnimComp> = {
  'spark-de-scale': ScaleAnim,
  'spark-de-job-vs-platform': JobVsPlatformAnim,
  'spark-de-driver-executors': DriverExecutorsAnim,
  'spark-de-pieces-map': PiecesMapAnim,
  'spark-de-stage-shuffle': StageShuffleAnim,
  'spark-de-lazy-action': LazyActionAnim,
  'spark-de-filter-project': FilterProjectAnim,
  'spark-de-sample': SampleAnim,
  'spark-de-derive': DeriveAnim,
  'spark-de-union': UnionAnim,
  'spark-de-groupby': GroupByAnim,
  'spark-de-window': WindowAnim,
  'spark-de-inner-left': InnerLeftAnim,
  'spark-de-anti-join': AntiJoinAnim,
  'spark-de-skew': SkewAnim,
  'spark-de-salt': SaltAnim,
  'spark-de-broadcast-vs-smj': BroadcastVsSmjAnim,
  'spark-de-shuffle-parts': ShufflePartsAnim,
  'spark-de-aqe': AqeAnim,
  'spark-de-coalesce': CoalesceAnim,
  'spark-de-prune': PruneAnim,
  'spark-de-small-files': SmallFilesAnim,
  'spark-de-idempotent': IdempotentAnim,
  'spark-de-watermark': WatermarkAnim,
};

export type SparkDeReadingFigureAnimation = Extract<
  ReadingFigureAnimation,
  keyof typeof SPARK_DE_ANIM_MAP
>;
