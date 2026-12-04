import React from 'react';
import type { ReadingFigureAnimation } from '../constants/k8sReadings';
import { registerReadingAnims, type ReadingAnimComp } from './readingAnimRegistry';

/** Databases blog figures — same dark primer / brand-green language as HTTP / Git. */

function shell(id: string, animate: boolean, body: React.ReactNode): JSX.Element {
  return (
    <div
      className={`git-motion db-motion db-motion--${id}${animate ? '' : ' git-motion--still'}`}
      aria-hidden
    >
      {body}
    </div>
  );
}

function DbmsIsSoftwareAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'dbms-is-software',
    animate,
    <>
      <p className="git-motion-thesis">
        On a <strong>machine</strong>: the <strong>DBMS</strong> runs as a process; the{' '}
        <strong>database</strong> is the data on disk.
      </p>
      <div className="db-dbms">
        <div className="db-dbms-layer is-app" data-i="1">
          <span className="db-dbms-kicker">Your application</span>
          <code>sends SQL</code>
        </div>
        <span className="db-dbms-arrow" data-i="2" aria-hidden>
          ↕ queries
        </span>
        <div className="db-dbms-machine" data-i="3">
          <header className="db-dbms-machine-head">
            <span className="db-dbms-kicker">Machine</span>
          </header>
          <div className="db-dbms-stack">
            <div className="db-dbms-layer is-dbms" data-i="4">
              <span className="db-dbms-kicker">DBMS (software · process)</span>
              <strong>Postgres · MySQL · Oracle…</strong>
              <em>listens · reads · writes</em>
              <small>you install · then start</small>
            </div>
            <span className="db-dbms-stack-arrow" aria-hidden>
              ↕ reads / writes
            </span>
            <div className="db-dbms-layer is-data" data-i="5">
              <span className="db-dbms-kicker">Database (data)</span>
              <code>files on disk</code>
              <small>tables · rows · indexes</small>
            </div>
          </div>
        </div>
      </div>
      <p className="git-motion-footnote">
        People often say “Postgres DB” or “Oracle DB” for the running DBMS — not only for the files
      </p>
    </>,
  );
}

function PsqlClientAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'psql-client',
    animate,
    <>
      <p className="git-motion-thesis">
        <strong>psql</strong> is a <strong>client</strong>. It connects to the Postgres{' '}
        <strong>server</strong> (DBMS) that manages the database on disk.
      </p>
      <div className="db-client">
        <div className="db-client-card is-you" data-i="1">
          <span className="db-client-kicker">You · lab terminal</span>
          <code>type SQL</code>
        </div>
        <span className="db-client-arrow" data-i="2" aria-hidden>
          ↕
        </span>
        <div className="db-client-card is-client" data-i="3">
          <span className="db-client-kicker">psql (client)</span>
          <strong>sends your SQL · shows results</strong>
        </div>
        <span className="db-client-arrow" data-i="4" aria-hidden>
          ↕ connection
        </span>
        <div className="db-client-server" data-i="5">
          <header className="db-client-server-head">
            <span className="db-client-kicker">Lab machine</span>
          </header>
          <div className="db-client-card is-dbms">
            <span className="db-client-kicker">Postgres DBMS (server)</span>
            <em>listens · runs the query</em>
          </div>
          <span className="db-client-arrow is-soft" aria-hidden>
            ↕
          </span>
          <div className="db-client-card is-data">
            <span className="db-client-kicker">Database (on disk)</span>
            <code>showspot · tables · rows</code>
          </div>
        </div>
      </div>
      <p className="git-motion-footnote">
        Part A labs: you are the client user — not writing the booking app yet
      </p>
    </>,
  );
}

function AppForgetsAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'app-forgets',
    animate,
    <>
      <p className="git-motion-thesis">
        Same facts, two homes: <strong>app RAM</strong> forgets on crash.{' '}
        <strong>Disk</strong> keeps them.
      </p>
      <div className="db-persist">
        <div className="db-persist-crash" aria-hidden>
          <span>⚡ crash / restart</span>
        </div>
        <div className="db-persist-lanes">
          <div className="db-persist-lane is-ram">
            <header className="db-persist-lane-head">
              <span className="db-persist-kicker">App RAM</span>
              <span className="db-persist-badge is-bad">gone</span>
            </header>
            <div className="db-persist-tray">
              <span className="db-persist-chip" data-c="1">
                #41 pending
              </span>
              <span className="db-persist-chip" data-c="2">
                #42 paid
              </span>
              <span className="db-persist-empty">empty</span>
            </div>
            <p className="db-persist-note">variables die with the process</p>
          </div>
          <div className="db-persist-lane is-disk">
            <header className="db-persist-lane-head">
              <span className="db-persist-kicker">Database on disk</span>
              <span className="db-persist-badge is-ok">kept</span>
            </header>
            <div className="db-persist-tray is-files">
              <span className="db-persist-chip is-file" data-c="1">
                #41
              </span>
              <span className="db-persist-chip is-file" data-c="2">
                #42
              </span>
            </div>
            <p className="db-persist-note">Files outlive the app</p>
          </div>
        </div>
      </div>
      <p className="git-motion-footnote">
        If it must survive a restart, it belongs in the database — not only in memory
      </p>
    </>,
  );
}

function SqlSentenceAnim({ animate }: { animate: boolean }): JSX.Element {
  const parts = [
    { tag: 'SELECT', tip: 'which columns' },
    { tag: 'FROM', tip: 'which table' },
    { tag: 'WHERE', tip: 'which rows' },
    { tag: 'ORDER BY', tip: 'sort' },
    { tag: 'LIMIT', tip: 'cap rows' },
  ];
  return shell(
    'sql-sentence',
    animate,
    <>
      <p className="git-motion-thesis">
        Read SQL like a sentence: <strong>what</strong>, <strong>from where</strong>,{' '}
        <strong>which rows</strong>, then sort and cap.
      </p>
      <div className="db-sql-sentence">
        {parts.map((p, i) => (
          <div key={p.tag} className="db-sql-chip" data-i={i + 1}>
            <code>{p.tag}</code>
            <span>{p.tip}</span>
          </div>
        ))}
      </div>
      <p className="git-motion-footnote">Joins come later — this sheet stops before JOIN</p>
    </>,
  );
}

function PsqlMetaAnim({ animate }: { animate: boolean }): JSX.Element {
  const cmds = [
    { cmd: '\\dt', tip: 'list tables' },
    { cmd: '\\d orders', tip: 'describe one' },
    { cmd: '\\x', tip: 'wide rows' },
    { cmd: '\\q', tip: 'quit' },
  ];
  return shell(
    'psql-meta',
    animate,
    <>
      <p className="git-motion-thesis">
        In <strong>psql</strong>, backslash commands inspect the DBMS — they are not SQL.
      </p>
      <div className="db-psql-meta">
        {cmds.map((c, i) => (
          <div key={c.cmd} className="db-psql-chip" data-i={i + 1}>
            <code>{c.cmd}</code>
            <span>{c.tip}</span>
          </div>
        ))}
      </div>
      <p className="git-motion-footnote">SQL ends with `;` · meta-commands usually do not</p>
    </>,
  );
}

function TableAnatomyAnim({ animate }: { animate: boolean }): JSX.Element {
  const cols = ['id', 'name', 'email'];
  const rows = [
    ['1', 'Ada', 'ada@example.com'],
    ['2', 'Lin', 'lin@example.com'],
    ['3', 'Sam', 'sam@example.com'],
  ];
  return shell(
    'table-anatomy',
    animate,
    <>
      <p className="git-motion-thesis">
        A table is a named grid: <strong>columns</strong> are facts, each <strong>row</strong> is one
        thing.
      </p>
      <div className="db-table">
        <span className="db-table-name" data-i="1">
          customers
        </span>
        <table>
          <thead>
            <tr>
              {cols.map((c, i) => (
                <th key={c} data-c={i + 1} className={c === 'id' ? 'is-pk' : undefined}>
                  {c}
                  {c === 'id' ? <small>PK</small> : null}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, ri) => (
              <tr key={r[0]} data-r={ri + 1}>
                {r.map((cell) => (
                  <td key={cell}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="git-motion-footnote">Primary key uniquely names each row — here, id</p>
    </>,
  );
}

function SelectWhereAnim({ animate }: { animate: boolean }): JSX.Element {
  const rows = [
    { id: '40', status: 'paid', keep: false },
    { id: '41', status: 'pending', keep: true },
    { id: '42', status: 'pending', keep: true },
    { id: '43', status: 'cancelled', keep: false },
  ];
  return shell(
    'select-where',
    animate,
    <>
      <p className="git-motion-thesis">
        <strong>WHERE</strong> chooses rows. <strong>SELECT</strong> chooses columns.
      </p>
      <div className="db-where">
        <div className="db-where-stack" data-i="1">
          <span className="db-where-kicker">orders</span>
          {rows.map((r) => (
            <div
              key={r.id}
              className={`db-where-row${r.keep ? ' is-keep' : ' is-drop'}`}
              data-keep={r.keep ? '1' : '0'}
            >
              <code>#{r.id}</code>
              <em>{r.status}</em>
            </div>
          ))}
        </div>
        <div className="db-where-filter" data-i="2">
          <code>WHERE status = &apos;pending&apos;</code>
        </div>
        <div className="db-where-out" data-i="3">
          <span className="db-where-kicker">result</span>
          <code>41 · pending · …</code>
          <code>42 · pending · …</code>
        </div>
      </div>
      <p className="git-motion-footnote">Non-matching rows never appear in the result set</p>
    </>,
  );
}

function IdsVsDetailsAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'ids-vs-details',
    animate,
    <>
      <p className="git-motion-thesis">
        An order row stores a <strong>customer id</strong> — not a full copy of the customer.
      </p>
      <div className="db-ids">
        <div className="db-ids-card is-alone" data-i="1">
          <span className="db-ids-kicker">orders (alone)</span>
          <code>id: 42</code>
          <code>customer_id: 7</code>
          <code>total_cents: 1999</code>
          <em className="is-bad">who is 7?</em>
        </div>
        <div className="db-ids-link" data-i="2" aria-hidden>
          <span />
          <strong>customer_id → id</strong>
        </div>
        <div className="db-ids-card is-joined" data-i="3">
          <span className="db-ids-kicker">orders + customers</span>
          <code>order 42</code>
          <code>Ada Lerner</code>
          <code>ada@example.com</code>
          <em className="is-ok">details via related table</em>
        </div>
      </div>
      <p className="git-motion-footnote">Foreign keys point; joins (next) follow the pointer</p>
    </>,
  );
}

function FkPointerAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'fk-pointer',
    animate,
    <>
      <p className="git-motion-thesis">
        A <strong>foreign key</strong> is a pointer — the order stores an id, not a copy of the customer.
      </p>
      <div className="db-fk">
        <div className="db-fk-card" data-i="1">
          <span className="db-fk-kicker">orders</span>
          <code>id: 42</code>
          <code className="is-fk">customer_id: 7</code>
          <code>total_cents: 1999</code>
        </div>
        <div className="db-fk-arrow" data-i="2" aria-hidden>
          <span />
          <strong>points to</strong>
        </div>
        <div className="db-fk-card is-target" data-i="3">
          <span className="db-fk-kicker">customers</span>
          <code className="is-pk">id: 7</code>
          <code>Ada Lerner</code>
          <code>ada@example.com</code>
        </div>
      </div>
      <p className="git-motion-footnote">Change the customer once — every order still points at the right person</p>
    </>,
  );
}

function InnerVsLeftAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'inner-vs-left',
    animate,
    <>
      <p className="git-motion-thesis">
        <strong>INNER</strong> drops loners. <strong>LEFT</strong> keeps the left side and fills gaps with NULL.
      </p>
      <div className="db-join2">
        <div className="db-join2-panel" data-i="1">
          <span className="db-join2-kicker">INNER JOIN</span>
          <div className="db-join2-row is-match">
            <code>pay 1</code>
            <em>→ order 10</em>
          </div>
          <div className="db-join2-row is-gone">
            <code>pay 2</code>
            <em>no order — dropped</em>
          </div>
        </div>
        <div className="db-join2-panel is-left" data-i="2">
          <span className="db-join2-kicker">LEFT JOIN</span>
          <div className="db-join2-row is-match">
            <code>pay 1</code>
            <em>→ order 10</em>
          </div>
          <div className="db-join2-row is-null">
            <code>pay 2</code>
            <em>order = NULL</em>
          </div>
        </div>
      </div>
      <p className="git-motion-footnote">Orphans show up only when you keep the unmatched left rows</p>
    </>,
  );
}

function GroupCollapseAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'group-collapse',
    animate,
    <>
      <p className="git-motion-thesis">
        <strong>GROUP BY</strong> folds many detail rows into one summary per bucket.
      </p>
      <div className="db-grp">
        <div className="db-grp-detail" data-i="1">
          <span className="db-grp-kicker">orders</span>
          {['A·paid', 'A·paid', 'A·paid', 'B·paid', 'B·paid'].map((t, i) => (
            <code key={`${t}-${i}`} data-r={i + 1}>
              {t}
            </code>
          ))}
        </div>
        <div className="db-grp-arrow" data-i="2" aria-hidden>
          →
        </div>
        <div className="db-grp-out" data-i="3">
          <span className="db-grp-kicker">per store</span>
          <div className="db-grp-bar" data-b="1">
            <strong>A</strong>
            <span>3 orders · $…</span>
          </div>
          <div className="db-grp-bar" data-b="2">
            <strong>B</strong>
            <span>2 orders · $…</span>
          </div>
        </div>
      </div>
      <p className="git-motion-footnote">One result row per group — detail rows are gone</p>
    </>,
  );
}

function WhereVsHavingAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'where-vs-having',
    animate,
    <>
      <p className="git-motion-thesis">
        <strong>WHERE</strong> filters rows. <strong>HAVING</strong> filters groups after you aggregate.
      </p>
      <div className="db-whv">
        <div className="db-whv-panel is-bad" data-i="1">
          <span className="db-whv-kicker">Wrong · WHERE first</span>
          <small>drop seats before counting</small>
          <em>capacity looks empty</em>
        </div>
        <div className="db-whv-panel is-good" data-i="2">
          <span className="db-whv-kicker">Right · HAVING</span>
          <small>COUNT seats per event</small>
          <em>keep under-full groups</em>
        </div>
      </div>
      <p className="git-motion-footnote">Ask: is the rule about one row, or about the whole pile?</p>
    </>,
  );
}

function WindowVsGroupAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'window-vs-group',
    animate,
    <>
      <p className="git-motion-thesis">
        Windows keep every row and add a measure. GROUP BY collapses to one total.
      </p>
      <div className="db-win">
        <div className="db-win-panel" data-i="1">
          <span className="db-win-kicker">GROUP BY</span>
          <code className="is-only">total = 3</code>
          <small>detail rows gone</small>
        </div>
        <div className="db-win-panel is-win" data-i="2">
          <span className="db-win-kicker">WINDOW</span>
          <code data-r="1">#41 · running 1</code>
          <code data-r="2">#42 · running 2</code>
          <code data-r="3">#43 · running 3</code>
        </div>
      </div>
      <p className="git-motion-footnote">Use a window when the timeline (or each row) still matters</p>
    </>,
  );
}

function CtePipelineAnim({ animate }: { animate: boolean }): JSX.Element {
  const steps = [
    { n: '1', title: 'scoped', note: 'filter the week' },
    { n: '2', title: 'totals', note: 'SUM per store' },
    { n: '3', title: 'final', note: 'SELECT + ORDER' },
  ];
  return shell(
    'cte-pipeline',
    animate,
    <>
      <p className="git-motion-thesis">
        A <strong>CTE</strong> names each step so a long report reads left to right.
      </p>
      <ol className="db-cte">
        {steps.map((s, i) => (
          <li key={s.n} data-i={i + 1}>
            <b>{s.n}</b>
            <span>
              <strong>{s.title}</strong>
              <small>{s.note}</small>
            </span>
          </li>
        ))}
      </ol>
      <p className="git-motion-footnote">WITH step1 AS (…) , step2 AS (…) SELECT … FROM step2</p>
    </>,
  );
}

function WhereSafetyAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'where-safety',
    animate,
    <>
      <p className="git-motion-thesis">
        A missing <strong>WHERE</strong> rewrites every row. Target the id you mean.
      </p>
      <div className="db-ws">
        <div className="db-ws-panel is-bad" data-i="1">
          <span className="db-ws-kicker">UPDATE … SET price</span>
          <div className="db-ws-rows">
            {[1, 2, 3, 4].map((n) => (
              <code key={n} className="is-hot" data-r={n}>
                #{n} · red
              </code>
            ))}
          </div>
          <em>whole table changed</em>
        </div>
        <div className="db-ws-panel is-good" data-i="2">
          <span className="db-ws-kicker">… WHERE id = 7</span>
          <div className="db-ws-rows">
            <code data-r="1">#5</code>
            <code className="is-hot" data-r="2">
              #7 · fixed
            </code>
            <code data-r="3">#9</code>
          </div>
          <em>one row only</em>
        </div>
      </div>
      <p className="git-motion-footnote">SELECT with the same WHERE first — then UPDATE</p>
    </>,
  );
}

function TxnAllOrNothingAnim({ animate }: { animate: boolean }): JSX.Element {
  const steps = ['refund row', 'payment', 'order', 'stock'];
  return shell(
    'txn-all-or-nothing',
    animate,
    <>
      <p className="git-motion-thesis">
        A transaction <strong>commits all steps</strong> — or rolls every one back.
      </p>
      <div className="db-txn">
        <div className="db-txn-panel is-ok" data-i="1">
          <span className="db-txn-kicker">Happy path</span>
          <ol>
            {steps.map((s, i) => (
              <li key={s} data-s={i + 1}>
                {s}
              </li>
            ))}
          </ol>
          <em>COMMIT</em>
        </div>
        <div className="db-txn-panel is-fail" data-i="2">
          <span className="db-txn-kicker">Step 3 fails</span>
          <ol>
            {steps.map((s, i) => (
              <li key={s} data-s={i + 1} className={i === 2 ? 'is-boom' : undefined}>
                {s}
              </li>
            ))}
          </ol>
          <em>ROLLBACK → clean</em>
        </div>
      </div>
      <p className="git-motion-footnote">Partial success is the bug transactions exist to prevent</p>
    </>,
  );
}

function SeqVsIndexAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'seq-vs-index',
    animate,
    <>
      <p className="git-motion-thesis">
        Seq scan walks the table. An <strong>index</strong> seeks the matching key.
      </p>
      <div className="db-idx">
        <div className="db-idx-panel" data-i="1">
          <span className="db-idx-kicker">Seq scan</span>
          <div className="db-idx-walk">
            {['row', 'row', 'row', 'hit', 'row'].map((t, i) => (
              <code key={i} data-r={i + 1} className={t === 'hit' ? 'is-hit' : undefined}>
                {t}
              </code>
            ))}
          </div>
          <em>check every row</em>
        </div>
        <div className="db-idx-panel is-good" data-i="2">
          <span className="db-idx-kicker">Index on phone</span>
          <code className="db-idx-jump">phone → id 42</code>
          <em>jump to the match</em>
        </div>
      </div>
      <p className="git-motion-footnote">Add indexes on hot filters and joins — not on every column</p>
    </>,
  );
}

function NPlusOneAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'n-plus-one',
    animate,
    <>
      <p className="git-motion-thesis">
        <strong>N+1</strong> multiplies round trips. One join brings the same payload home once.
      </p>
      <div className="db-np1">
        <div className="db-np1-panel is-bad" data-i="1">
          <span className="db-np1-kicker">1 + N queries</span>
          <code>SELECT orders</code>
          <code>SELECT items WHERE order=1</code>
          <code>SELECT items WHERE order=2</code>
          <code>… × N</code>
        </div>
        <div className="db-np1-panel is-good" data-i="2">
          <span className="db-np1-kicker">One JOIN</span>
          <code>orders ⟕ items</code>
          <em>one round trip</em>
        </div>
      </div>
      <p className="git-motion-footnote">Same data — fewer chats with the database</p>
    </>,
  );
}

function RequestToRowsAnim({ animate }: { animate: boolean }): JSX.Element {
  const steps = ['POST /orders', 'validate', 'BEGIN', 'INSERT', 'COMMIT', '201'];
  return shell(
    'request-to-rows',
    animate,
    <>
      <p className="git-motion-thesis">
        HTTP success should follow a <strong>committed write</strong> — not replace it.
      </p>
      <ol className="db-req">
        {steps.map((s, i) => (
          <li key={s} data-i={i + 1}>
            {s}
          </li>
        ))}
      </ol>
      <p className="git-motion-footnote">Handler shapes the response · repository runs the SQL</p>
    </>,
  );
}

function MigrateOnBootAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'migrate-on-boot',
    animate,
    <>
      <p className="git-motion-thesis">
        <strong>Migrate first</strong>, then listen — callers should not hit a missing table.
      </p>
      <div className="db-mig">
        <div className="db-mig-step" data-i="1">
          <span>empty DB</span>
        </div>
        <div className="db-mig-arrow" data-i="2" aria-hidden>
          →
        </div>
        <div className="db-mig-step is-mid" data-i="3">
          <span>0001_init</span>
        </div>
        <div className="db-mig-arrow" data-i="4" aria-hidden>
          →
        </div>
        <div className="db-mig-step is-ok" data-i="5">
          <span>tables · listen</span>
        </div>
      </div>
      <p className="git-motion-footnote">Schema is versioned code — same shape in every environment</p>
    </>,
  );
}

function ConstraintWallAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'constraint-wall',
    animate,
    <>
      <p className="git-motion-thesis">
        The database <strong>rejects</strong> bad writes. Map that to a clear <code>409</code>.
      </p>
      <div className="db-wall">
        <div className="db-wall-lane" data-i="1">
          <code>INSERT duplicate seat</code>
          <span className="db-wall-block">UNIQUE</span>
          <em>rejected</em>
        </div>
        <div className="db-wall-lane is-api" data-i="2">
          <code>API → 409 Conflict</code>
          <em>client can retry elsewhere</em>
        </div>
      </div>
      <p className="git-motion-footnote">App checks help · constraints are the last line</p>
    </>,
  );
}

function CounterDriftAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'counter-drift',
    animate,
    <>
      <p className="git-motion-thesis">
        A denormalized counter must share the <strong>same transaction</strong> as the detail rows.
      </p>
      <div className="db-drift">
        <div className="db-drift-panel is-bad" data-i="1">
          <span className="db-drift-kicker">Separate commits</span>
          <code>seats = 3</code>
          <code>counter = 2</code>
          <em>drift</em>
        </div>
        <div className="db-drift-panel is-good" data-i="2">
          <span className="db-drift-kicker">One txn</span>
          <code>seats = 3</code>
          <code>counter = 3</code>
          <em>aligned</em>
        </div>
      </div>
      <p className="git-motion-footnote">If both must agree, write both before COMMIT</p>
    </>,
  );
}

function ExpandContractAnim({ animate }: { animate: boolean }): JSX.Element {
  const phases = [
    { t: 'expand', n: 'add new column' },
    { t: 'migrate', n: 'dual-write / backfill' },
    { t: 'contract', n: 'drop old path' },
  ];
  return shell(
    'expand-contract',
    animate,
    <>
      <p className="git-motion-thesis">
        Evolve schema in phases so writers never stop: <strong>expand → migrate → contract</strong>.
      </p>
      <ol className="db-xc">
        {phases.map((p, i) => (
          <li key={p.t} data-i={i + 1}>
            <b>{i + 1}</b>
            <span>
              <strong>{p.t}</strong>
              <small>{p.n}</small>
            </span>
          </li>
        ))}
      </ol>
      <p className="git-motion-footnote">Locking rewrites block sales — phased changes do not</p>
    </>,
  );
}

function PoolHangAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'pool-hang',
    animate,
    <>
      <p className="git-motion-thesis">
        Waiting forever on a busy pool hangs requests. Prefer a <strong>checkout timeout</strong>.
      </p>
      <div className="db-pool">
        <div className="db-pool-panel is-bad" data-i="1">
          <span className="db-pool-kicker">No timeout</span>
          <code>checkout…</code>
          <em>spin forever</em>
        </div>
        <div className="db-pool-panel is-good" data-i="2">
          <span className="db-pool-kicker">Fail fast</span>
          <code>timeout → 503</code>
          <em>client can back off</em>
        </div>
      </div>
      <p className="git-motion-footnote">Finite pools need finite waits</p>
    </>,
  );
}

function TwoBuyersAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'two-buyers',
    animate,
    <>
      <p className="git-motion-thesis">
        Two buyers, one seat — uniqueness + a transaction make the loser a <strong>409</strong>.
      </p>
      <div className="db-buy">
        <div className="db-buy-panel is-bad" data-i="1">
          <span className="db-buy-kicker">No guard</span>
          <code>A → 201</code>
          <code>B → 201</code>
          <em>double booked</em>
        </div>
        <div className="db-buy-panel is-good" data-i="2">
          <span className="db-buy-kicker">UNIQUE + txn</span>
          <code>A → 201</code>
          <code>B → 409</code>
          <em>one winner</em>
        </div>
      </div>
      <p className="git-motion-footnote">Correctness under concurrency is a database job</p>
    </>,
  );
}

function IdempotentChargeAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'idempotent-charge',
    animate,
    <>
      <p className="git-motion-thesis">
        Retries without a key can <strong>double-charge</strong>. Same key replays once.
      </p>
      <div className="db-idem">
        <div className="db-idem-panel is-bad" data-i="1">
          <span className="db-idem-kicker">No key</span>
          <code>charge</code>
          <code>charge again</code>
          <em>two payments</em>
        </div>
        <div className="db-idem-panel is-good" data-i="2">
          <span className="db-idem-kicker">Idempotency-Key</span>
          <code>charge → paid</code>
          <code>retry → same</code>
          <em>one charge</em>
        </div>
      </div>
      <p className="git-motion-footnote">Store the key with the payment row — replay the outcome</p>
    </>,
  );
}

export const DATABASES_ANIM_MAP = {
  'db-app-forgets': AppForgetsAnim,
  'db-dbms-is-software': DbmsIsSoftwareAnim,
  'db-psql-client': PsqlClientAnim,
  'db-sql-sentence': SqlSentenceAnim,
  'db-psql-meta': PsqlMetaAnim,
  'db-table-anatomy': TableAnatomyAnim,
  'db-select-where': SelectWhereAnim,
  'db-ids-vs-details': IdsVsDetailsAnim,
  'db-fk-pointer': FkPointerAnim,
  'db-inner-vs-left': InnerVsLeftAnim,
  'db-group-collapse': GroupCollapseAnim,
  'db-where-vs-having': WhereVsHavingAnim,
  'db-window-vs-group': WindowVsGroupAnim,
  'db-cte-pipeline': CtePipelineAnim,
  'db-where-safety': WhereSafetyAnim,
  'db-txn-all-or-nothing': TxnAllOrNothingAnim,
  'db-seq-vs-index': SeqVsIndexAnim,
  'db-n-plus-one': NPlusOneAnim,
  'db-request-to-rows': RequestToRowsAnim,
  'db-migrate-on-boot': MigrateOnBootAnim,
  'db-constraint-wall': ConstraintWallAnim,
  'db-counter-drift': CounterDriftAnim,
  'db-expand-contract': ExpandContractAnim,
  'db-pool-hang': PoolHangAnim,
  'db-two-buyers': TwoBuyersAnim,
  'db-idempotent-charge': IdempotentChargeAnim,
};

registerReadingAnims(DATABASES_ANIM_MAP as Record<string, ReadingAnimComp>);

if (import.meta.hot) {
  import.meta.hot.accept((mod) => {
    const next = (mod as { DATABASES_ANIM_MAP?: typeof DATABASES_ANIM_MAP } | undefined)
      ?.DATABASES_ANIM_MAP;
    if (next) registerReadingAnims(next as Record<string, ReadingAnimComp>);
  });
}

export type DatabasesReadingFigureAnimation = Extract<
  ReadingFigureAnimation,
  keyof typeof DATABASES_ANIM_MAP
>;
