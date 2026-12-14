import React from 'react';
import type { ReadingFigureAnimation } from '../constants/k8sReadings';
import { registerReadingAnims, type ReadingAnimComp } from './readingAnimRegistry';

/** LSM minor figures — same dark primer / brand-green language as the track blogs. */

function shell(id: string, animate: boolean, body: React.ReactNode): JSX.Element {
  return (
    <div
      className={`git-motion lsm-motion lsm-motion--${id}${animate ? '' : ' git-motion--still'}`}
      aria-hidden
    >
      {body}
    </div>
  );
}

function BtreeInPlaceAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'btree',
    animate,
    <>
      <p className="git-motion-thesis">
        A B-tree keeps each key in <strong>one leaf</strong>. Get and put walk the same path, then
        the write <strong>changes that page</strong>.
      </p>
      <div className="lsm-btree">
        <div className="lsm-box is-root" data-i="1">
          <span className="lsm-kicker">root</span>
          <strong>g | p</strong>
        </div>
        <div className="lsm-btree-arms" data-i="2" aria-hidden>
          <span />
          <span className="is-path" />
          <span />
        </div>
        <div className="lsm-btree-leaves">
          <div className="lsm-box" data-i="3">
            <code>abcdef</code>
          </div>
          <div className="lsm-box is-hit" data-i="4">
            <code>ghi…o</code>
            <em>changed</em>
          </div>
          <div className="lsm-box" data-i="5">
            <code>pqr…z</code>
          </div>
        </div>
      </div>
      <p className="lsm-swap">
        <em data-i="1">get(k) follows one root-to-leaf path</em>
        <em data-i="2">put(k) uses that path and rewrites the leaf</em>
      </p>
      <p className="git-motion-footnote">Leaves stay sorted. A full page splits. Keys still live in one place.</p>
    </>,
  );
}

function AppendMergeAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'append',
    animate,
    <>
      <p className="git-motion-thesis">
        An LSM tree <strong>never edits a file in place</strong>. New data is appended, then merged
        later. The <strong>newest</strong> copy answers a read.
      </p>
      <div className="lsm-append">
        <div className="lsm-append-write">
          <div className="lsm-chip" data-i="1">
            put(k)
          </div>
          <span className="lsm-arrow" data-i="2">
            →
          </span>
          <div className="lsm-box is-mem" data-i="3">
            <span className="lsm-kicker">memtable</span>
            <strong>sorted, in memory</strong>
          </div>
          <span className="lsm-arrow is-dashed" data-i="4">
            flush
          </span>
          <div className="lsm-sst-stack" data-i="5">
            <div className="lsm-box is-new" data-i="6">
              SSTable 3 <small>newest</small>
            </div>
            <div className="lsm-box" data-i="7">
              SSTable 2
            </div>
            <div className="lsm-box is-old" data-i="8">
              SSTable 1 <small>oldest</small>
            </div>
          </div>
        </div>
        <p className="lsm-get-line">
          <span data-i="3">memtable</span>
          <span aria-hidden>→</span>
          <span data-i="6">SSTable 3</span>
          <span aria-hidden>→</span>
          <span data-i="7">2</span>
          <span aria-hidden>→</span>
          <span data-i="8">1</span>
          <em>first answer wins</em>
        </p>
        <div className="lsm-compact-note" data-i="9">
          Background compaction merges files and keeps the newest version of each key.
        </div>
      </div>
    </>,
  );
}

const PATHS: { id: string; kicker: string; steps: { label: string; note?: string; end?: boolean }[] }[] = [
  {
    id: 'write',
    kicker: 'Write path',
    steps: [
      { label: 'Put / Delete' },
      { label: 'Append to the write-ahead log' },
      { label: 'Insert into the memtable' },
      { label: 'Flush to an SSTable', end: true },
    ],
  },
  {
    id: 'read',
    kicker: 'Read path',
    steps: [
      { label: 'Get' },
      { label: 'Memtable' },
      { label: 'Newest SSTable' },
      { label: 'Older SSTables' },
      { label: 'First answer wins', end: true },
    ],
  },
  {
    id: 'background',
    kicker: 'Background',
    steps: [
      { label: 'Many small SSTables' },
      { label: 'Compaction merges them' },
      { label: 'Fewer, larger files', note: 'dead data gone', end: true },
    ],
  },
];

function ThreePathsAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'paths',
    animate,
    <>
      <p className="git-motion-thesis">
        Each path is walked <strong>top to bottom</strong>. A write falls into a new file. A read
        stops at the <strong>first answer</strong>.
      </p>
      <div className="lsm-paths">
        {PATHS.map((path) => (
          <div className={`lsm-path lsm-path--${path.id}`} key={path.id}>
            <span className="lsm-kicker">{path.kicker}</span>
            <div className="lsm-path-stack">
              <span className="lsm-path-drop" aria-hidden />
              {path.steps.map((step, index) => (
                <React.Fragment key={step.label}>
                  {index > 0 ? (
                    <span className="lsm-arrow lsm-path-down" aria-hidden>
                      ↓
                    </span>
                  ) : null}
                  <div
                    className={`lsm-box${step.end ? ' is-end' : ''}`}
                    data-i={String(index + 1)}
                  >
                    {step.label}
                    {step.note ? <small>{step.note}</small> : null}
                  </div>
                </React.Fragment>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="git-motion-footnote">
        Compaction falls through the pile in the background and leaves fewer files.
      </p>
    </>,
  );
}

function MemtableHereAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'here',
    animate,
    <>
      <p className="git-motion-thesis">
        This chapter is the <strong>memtable</strong>. Every write lands here. Every get checks
        here first.
      </p>
      <div className="lsm-here">
        <div className="lsm-here-row">
          <span className="lsm-here-ch">ch 2</span>
          <div className="lsm-box is-later">Write-ahead log</div>
        </div>
        <span className="lsm-arrow">↓</span>
        <div className="lsm-here-row is-now">
          <span className="lsm-here-ch">now</span>
          <div className="lsm-box is-here">Memtable</div>
          <span className="lsm-here-pin">you are here</span>
        </div>
        <span className="lsm-arrow">
          ↓ <small>flush when full</small>
        </span>
        <div className="lsm-here-row">
          <span className="lsm-here-ch">ch 3</span>
          <div className="lsm-box is-later">SSTables</div>
        </div>
      </div>
      <p className="git-motion-footnote">
        Chapter 4 searches newest first. Chapter 5 merges files. Neither exists until this buffer
        is sorted.
      </p>
    </>,
  );
}

const SKIP_COLS = ['head', '10', '20', '35', '40', '50', 'nil'] as const;

const SKIP_ROWS: { level: string; keys: string[] }[] = [
  { level: 'level 2', keys: ['head', '20', '50', 'nil'] },
  { level: 'level 1', keys: ['head', '20', '35', '50', 'nil'] },
  { level: 'level 0', keys: ['head', '10', '20', '35', '40', '50', 'nil'] },
];

/** Search for 40: which cell lights on which beat. */
const SKIP_STEP: Record<string, string> = {
  'level 2:head': '1',
  'level 2:20': '2',
  'level 1:20': '3',
  'level 1:35': '4',
  'level 0:35': '5',
  'level 0:40': '6',
};

function SkiplistAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'skiplist',
    animate,
    <>
      <p className="git-motion-thesis">
        Looking for <strong>40</strong>. Ride the high lane, drop when the next key would pass it.
        Do not restart from <strong>head</strong>.
      </p>
      <div className="lsm-skip">
        {SKIP_ROWS.map((row, rowIndex) => (
          <div className="lsm-skip-row" key={row.level}>
            <span className="lsm-skip-level">{row.level}</span>
            {SKIP_COLS.map((col) => {
              const present = row.keys.includes(col);
              const step = SKIP_STEP[`${row.level}:${col}`];
              const below = SKIP_ROWS[rowIndex + 1];
              const tower = present && col !== 'nil' && Boolean(below?.keys.includes(col));
              return (
                <span
                  key={col}
                  className={`lsm-skip-cell${present ? ' is-node' : ''}${tower ? ' is-tower' : ''}${
                    col === '40' && row.level === 'level 0' ? ' is-target' : ''
                  }`}
                  data-i={step}
                >
                  {present ? col : ''}
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <p className="lsm-swap">
        <em data-i="1">Start at head on level 2</em>
        <em data-i="2">20 is before 40 — move right</em>
        <em data-i="3">50 is past 40 — drop to level 1, stay on 20</em>
        <em data-i="4">35 is before 40 — move right</em>
        <em data-i="5">50 is past 40 — drop to level 0, stay on 35</em>
        <em data-i="6">40 is the first key that is not smaller. Stop.</em>
      </p>
      <p className="git-motion-footnote">
        20 and 50 are one tower each, drawn on every lane they reach. Level 0 holds every key.
      </p>
    </>,
  );
}

function TombstoneAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'tomb',
    animate,
    <>
      <p className="git-motion-thesis">
        Forgetting a key lets the old disk value <strong>come back</strong>. A tombstone says
        deleted, and the lookup <strong>stops</strong>.
      </p>
      <div className="lsm-tomb">
        <div className="lsm-tomb-panel is-bad">
          <span className="lsm-kicker">Wrong</span>
          <strong>Get(&quot;order:7&quot;)</strong>
          <span className="lsm-arrow">↓</span>
          <div className="lsm-box" data-i="1">
            memtable <small>empty — key removed</small>
          </div>
          <span className="lsm-arrow">↓</span>
          <div className="lsm-box is-hit" data-i="2">
            SSTable <small>order:7 = paid</small>
          </div>
          <em>old value returns</em>
        </div>
        <div className="lsm-tomb-panel is-good">
          <span className="lsm-kicker">Right</span>
          <strong>Get(&quot;order:7&quot;)</strong>
          <span className="lsm-arrow">↓</span>
          <div className="lsm-box is-stop" data-i="3">
            memtable <small>order:7 tombstone</small>
          </div>
          <span className="lsm-arrow">↓ stop</span>
          <div className="lsm-box is-skip" data-i="4">
            SSTable <small>order:7 = paid · never read</small>
          </div>
          <em>not found — stays deleted</em>
        </div>
      </div>
    </>,
  );
}

const WALK = [
  { key: 'a', note: '', step: '' },
  { key: 'b', note: '', step: '' },
  { key: 'd', note: 'first ≥ c', step: '2' },
  { key: 'f', note: 'Next', step: '3' },
  { key: 'k', note: 'Next', step: '4' },
  { key: 'nil', note: 'Valid is false', step: '5' },
];

function Level0WalkAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'walk',
    animate,
    <>
      <p className="git-motion-thesis">
        <strong>Seek(&quot;c&quot;)</strong> lands on the first level-0 key that is not smaller.
        <strong> Next</strong> steps along that chain.
      </p>
      <div className="lsm-walk">
        <span className="lsm-kicker">level 0</span>
        <div className="lsm-walk-row">
          {WALK.map((node, index) => (
            <React.Fragment key={node.key}>
              {index > 0 ? <span className="lsm-arrow">→</span> : null}
              <div
                className={`lsm-box${node.key === 'nil' ? ' is-nil' : ''}${
                  node.key === 'd' ? ' is-land' : ''
                }`}
                data-i={node.step || undefined}
              >
                <strong>{node.key}</strong>
                {node.note ? <small>{node.note}</small> : null}
              </div>
            </React.Fragment>
          ))}
        </div>
      </div>
      <p className="lsm-swap">
        <em data-i="1">Higher lanes only get you here faster</em>
        <em data-i="2">Seek stops on d — first key ≥ c</em>
        <em data-i="3">Next moves to f</em>
        <em data-i="4">Next moves to k</em>
        <em data-i="5">nil means Valid is false</em>
      </p>
      <p className="git-motion-footnote">
        Flush and range scans both walk this chain, tombstones included.
      </p>
    </>,
  );
}

export const LSM_ANIM_MAP = {
  'lsm-btree-in-place': BtreeInPlaceAnim,
  'lsm-append-merge': AppendMergeAnim,
  'lsm-memtable-here': MemtableHereAnim,
  'lsm-skiplist': SkiplistAnim,
  'lsm-tombstone': TombstoneAnim,
  'lsm-level0-walk': Level0WalkAnim,
  'lsm-three-paths': ThreePathsAnim,
};

/** Chapter sketches stay the hand-drawn images. Motion ids are not substituted in. */
export function lsmAnimForImageSrc(_src: string): ReadingFigureAnimation | null {
  return null;
}

registerReadingAnims(LSM_ANIM_MAP as Record<string, ReadingAnimComp>);

if (import.meta.hot) {
  import.meta.hot.accept((mod) => {
    const next = (mod as { LSM_ANIM_MAP?: typeof LSM_ANIM_MAP } | undefined)?.LSM_ANIM_MAP;
    if (next) registerReadingAnims(next as Record<string, ReadingAnimComp>);
  });
}
