import React, { useCallback, useMemo, useState } from 'react';
import {
  SHOWSPOT_SCHEMA,
  type ShowspotSchemaColumn,
  type ShowspotSchemaTable,
} from '../constants/showspotSchema';

/** Compact layout — entire map fits in the brief panel without canvas scroll. */
const LAYOUT: Record<string, { x: number; y: number }> = {
  venues: { x: 28, y: 36 },
  seats: { x: 236, y: 36 },
  movies: { x: 444, y: 36 },
  shows: { x: 236, y: 230 },
  customers: { x: 28, y: 430 },
  bookings: { x: 236, y: 430 },
  booking_seats: { x: 444, y: 430 },
  payments: { x: 236, y: 640 },
  refunds: { x: 444, y: 640 },
};

const BOX_W = 176;
const ROW_H = 15;
const HEAD_H = 24;
const PAD = 6;
const CANVAS = { w: 648, h: 820 };

function boxHeight(colCount: number): number {
  return HEAD_H + PAD + Math.max(1, colCount) * ROW_H + PAD;
}

function colKind(notes?: string): 'pk' | 'fk' | 'plain' {
  const n = String(notes || '');
  if (/\bPK\b/i.test(n)) return 'pk';
  if (/\bFK\b/i.test(n)) return 'fk';
  return 'plain';
}

function parseEdge(from: string, to: string): {
  fromTable: string;
  fromCol: string;
  toTable: string;
  toCol: string;
} | null {
  const [fromTable, fromCol] = from.split('.');
  const [toTable, toCol] = to.split('.');
  if (!fromTable || !fromCol || !toTable || !toCol) return null;
  return { fromTable, fromCol, toTable, toCol };
}

function anchor(
  table: string,
  col: string,
  side: 'left' | 'right' | 'top' | 'bottom',
  tablesByName: Map<string, ShowspotSchemaTable>,
): { x: number; y: number } | null {
  const pos = LAYOUT[table];
  const t = tablesByName.get(table);
  if (!pos || !t) return null;
  const idx = Math.max(
    0,
    t.columns.findIndex((c) => c.name === col),
  );
  const midY = pos.y + HEAD_H + PAD + idx * ROW_H + ROW_H / 2;
  if (side === 'left') return { x: pos.x, y: midY };
  if (side === 'right') return { x: pos.x + BOX_W, y: midY };
  if (side === 'top') return { x: pos.x + BOX_W / 2, y: pos.y };
  return { x: pos.x + BOX_W / 2, y: pos.y + boxHeight(t.columns.length) };
}

function pickSides(
  fromTable: string,
  toTable: string,
): { fromSide: 'left' | 'right' | 'top' | 'bottom'; toSide: 'left' | 'right' | 'top' | 'bottom' } {
  const a = LAYOUT[fromTable];
  const b = LAYOUT[toTable];
  if (!a || !b) return { fromSide: 'right', toSide: 'left' };
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0
      ? { fromSide: 'right', toSide: 'left' }
      : { fromSide: 'left', toSide: 'right' };
  }
  return dy >= 0
    ? { fromSide: 'bottom', toSide: 'top' }
    : { fromSide: 'top', toSide: 'bottom' };
}

function EntityBox({
  table,
  x,
  y,
  selected,
  related,
  dimmed,
  onSelect,
}: {
  table: ShowspotSchemaTable;
  x: number;
  y: number;
  selected: boolean;
  related: boolean;
  dimmed: boolean;
  onSelect: (name: string) => void;
}): JSX.Element {
  const h = boxHeight(table.columns.length);
  const stateClass = selected
    ? ' erm-entity--selected'
    : related
      ? ' erm-entity--related'
      : dimmed
        ? ' erm-entity--dimmed'
        : '';
  return (
    <g
      className={`erm-entity${stateClass}`}
      transform={`translate(${x} ${y})`}
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={`Table ${table.name}${selected ? ', selected' : ''}`}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(table.name);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          onSelect(table.name);
        }
      }}
    >
      <rect className="erm-entity-box" width={BOX_W} height={h} rx={7} ry={7} />
      <rect className="erm-entity-head" width={BOX_W} height={HEAD_H} rx={7} ry={7} />
      <rect className="erm-entity-head-fill" y={10} width={BOX_W} height={HEAD_H - 10} />
      <text className="erm-entity-title" x={BOX_W / 2} y={16} textAnchor="middle">
        {table.name}
      </text>
      {table.columns.map((col: ShowspotSchemaColumn, i) => {
        const kind = colKind(col.notes);
        const cy = HEAD_H + PAD + i * ROW_H + 11;
        return (
          <text
            key={col.name}
            className={`erm-entity-col erm-entity-col--${kind}`}
            x={8}
            y={cy}
          >
            {kind === 'pk' ? '🔑 ' : kind === 'fk' ? '↗ ' : '· '}
            {col.name}
            <tspan className="erm-entity-type"> : {col.type}</tspan>
          </text>
        );
      })}
    </g>
  );
}

/** Compact ER panel for the lab brief (left) column — fit-to-width, clickable tables. */
export function ShowspotErmDiagram({ embedded = false }: { embedded?: boolean }): JSX.Element {
  const [selected, setSelected] = useState<string | null>(null);

  const tablesByName = useMemo(() => {
    const m = new Map<string, ShowspotSchemaTable>();
    SHOWSPOT_SCHEMA.tables.forEach((t) => m.set(t.name, t));
    return m;
  }, []);

  const edges = useMemo(
    () =>
      SHOWSPOT_SCHEMA.relationships
        .map((r) => parseEdge(r.from, r.to))
        .filter(
          (e): e is NonNullable<typeof e> =>
            e != null && Boolean(LAYOUT[e.fromTable] && LAYOUT[e.toTable]),
        ),
    [],
  );

  const relatedTables = useMemo(() => {
    if (!selected) return new Set<string>();
    const s = new Set<string>([selected]);
    edges.forEach((e) => {
      if (e.fromTable === selected) s.add(e.toTable);
      if (e.toTable === selected) s.add(e.fromTable);
    });
    return s;
  }, [edges, selected]);

  const selectedTable = selected ? tablesByName.get(selected) ?? null : null;
  const selectedRels = useMemo(() => {
    if (!selected) return [];
    return SHOWSPOT_SCHEMA.relationships.filter(
      (r) => r.from.startsWith(`${selected}.`) || r.to.startsWith(`${selected}.`),
    );
  }, [selected]);

  const onSelect = useCallback((name: string) => {
    setSelected((prev) => (prev === name ? null : name));
  }, []);

  const markerId = embedded ? 'erm-arrow-embedded' : 'erm-arrow';
  const hasFocus = Boolean(selected);

  return (
    <div className={`erm-diagram${embedded ? ' erm-diagram--embedded' : ''}`}>
      {embedded ? (
        <>
          <p className="statement-overview" style={{ marginBottom: 12 }}>
            Full map below — click a table to highlight its links and see columns. Same model as the
            Schema tab.
          </p>
          <div className="erm-legend" aria-label="Legend">
            <span>
              <i className="erm-legend-swatch erm-legend-swatch--pk" /> Primary key
            </span>
            <span>
              <i className="erm-legend-swatch erm-legend-swatch--fk" /> Foreign key
            </span>
            <span>
              <i className="erm-legend-swatch erm-legend-swatch--edge" /> Relationship
            </span>
          </div>
        </>
      ) : null}

      <div
        className="erm-canvas-wrap"
        onClick={() => setSelected(null)}
        role="presentation"
      >
        <svg
          className="erm-canvas"
          viewBox={`0 0 ${CANVAS.w} ${CANVAS.h}`}
          preserveAspectRatio="xMidYMin meet"
          role="img"
          aria-label="ShowSpot entity relationship diagram. Click a table for details."
        >
          <defs>
            <marker
              id={markerId}
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#6ee7b7" />
            </marker>
          </defs>

          <text className="erm-lane-label" x={28} y={22}>
            Place
          </text>
          <text className="erm-lane-label" x={236} y={216}>
            Catalog &amp; schedule
          </text>
          <text className="erm-lane-label" x={28} y={416}>
            Customers &amp; commerce
          </text>

          {edges.map((e) => {
            const { fromSide, toSide } = pickSides(e.fromTable, e.toTable);
            const a = anchor(e.fromTable, e.fromCol, fromSide, tablesByName);
            const b = anchor(e.toTable, e.toCol, toSide, tablesByName);
            if (!a || !b) return null;
            const mx = (a.x + b.x) / 2;
            const my = (a.y + b.y) / 2;
            const path =
              fromSide === 'left' || fromSide === 'right'
                ? `M ${a.x} ${a.y} C ${mx} ${a.y}, ${mx} ${b.y}, ${b.x} ${b.y}`
                : `M ${a.x} ${a.y} C ${a.x} ${my}, ${b.x} ${my}, ${b.x} ${b.y}`;
            const edgeActive =
              !hasFocus
              || ((e.fromTable === selected || e.toTable === selected)
                && relatedTables.has(e.fromTable)
                && relatedTables.has(e.toTable));
            const edgeDimmed = hasFocus && !edgeActive;
            return (
              <g
                key={`${e.fromTable}.${e.fromCol}->${e.toTable}.${e.toCol}`}
                className={
                  edgeActive && hasFocus
                    ? 'erm-edge-wrap erm-edge-wrap--active'
                    : edgeDimmed
                      ? 'erm-edge-wrap erm-edge-wrap--dimmed'
                      : 'erm-edge-wrap'
                }
              >
                <path className="erm-edge" d={path} markerEnd={`url(#${markerId})`} />
                <title>
                  {e.fromTable}.{e.fromCol} → {e.toTable}.{e.toCol}
                </title>
              </g>
            );
          })}

          {SHOWSPOT_SCHEMA.tables.map((table) => {
            const pos = LAYOUT[table.name];
            if (!pos) return null;
            const isSelected = selected === table.name;
            const isRelated = hasFocus && relatedTables.has(table.name) && !isSelected;
            const dimmed = hasFocus && !relatedTables.has(table.name);
            return (
              <EntityBox
                key={table.name}
                table={table}
                x={pos.x}
                y={pos.y}
                selected={isSelected}
                related={isRelated}
                dimmed={dimmed}
                onSelect={onSelect}
              />
            );
          })}
        </svg>
      </div>

      {selectedTable ? (
        <aside className="erm-detail" aria-live="polite">
          <div className="erm-detail-head">
            <h3>
              <code>{selectedTable.name}</code>
            </h3>
            <button
              type="button"
              className="erm-detail-clear"
              onClick={() => setSelected(null)}
            >
              Clear
            </button>
          </div>
          {selectedTable.blurb ? <p className="erm-detail-blurb">{selectedTable.blurb}</p> : null}
          <table className="erm-detail-cols">
            <thead>
              <tr>
                <th>Column</th>
                <th>Type</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {selectedTable.columns.map((c) => (
                <tr key={c.name}>
                  <td>
                    <code>{c.name}</code>
                  </td>
                  <td>{c.type}</td>
                  <td>{c.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {selectedRels.length > 0 ? (
            <>
              <h4 className="erm-detail-rel-title">Links</h4>
              <ul className="erm-detail-rels">
                {selectedRels.map((r) => (
                  <li key={`${r.from}->${r.to}`}>
                    <button
                      type="button"
                      className="erm-detail-rel-btn"
                      onClick={() => {
                        const other = r.from.startsWith(`${selected}.`)
                          ? r.to.split('.')[0]
                          : r.from.split('.')[0];
                        if (other) setSelected(other);
                      }}
                    >
                      <code>{r.from}</code>
                      <span aria-hidden> → </span>
                      <code>{r.to}</code>
                      {r.notes ? <em> — {r.notes}</em> : null}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </aside>
      ) : (
        <p className="erm-detail-hint">Click any table box to inspect columns and foreign keys.</p>
      )}

      {!embedded ? (
        <section className="erm-rel-list">
          <h2>All relationships</h2>
          <ul>
            {SHOWSPOT_SCHEMA.relationships.map((r) => (
              <li key={`${r.from}->${r.to}`}>
                <code>{r.from}</code>
                <span aria-hidden> → </span>
                <code>{r.to}</code>
                {r.notes ? <em> — {r.notes}</em> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
