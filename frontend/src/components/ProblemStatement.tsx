import React from 'react';
import CodeCopyButton from './CodeCopyButton';
import MarkdownProse from './MarkdownProse';
import ReadOnlyCodePane from './ReadOnlyCodePane';
import { ShowspotErmDiagram } from './ShowspotErmDiagram';
import { blogReferencesForLab } from '../constants/labBlogReferences';
import type { ChallengePublic, ChallengeFull } from '../types/domain';

export type ProblemStatementTab =
  | 'description'
  | 'guide'
  | 'theory'
  | 'data'
  | 'schema'
  | 'erm'
  | 'spec'
  | 'cluster'
  | 'knobs'
  | 'solution'
  | 'submissions'
  | 'notes'
  | 'resources'
  | 'runs';

export type SchemaColumn = {
  name?: string;
  column?: string;
  type: string;
  notes?: string;
};

export type SchemaTable = {
  name: string;
  blurb?: string;
  columns: SchemaColumn[];
};

export type ChallengeSchema = {
  overview?: string;
  tables?: SchemaTable[];
  relationships?: Array<{ from: string; to: string; notes?: string }>;
};

interface ProblemStatementProps {
  challenge: ChallengePublic | ChallengeFull | null | undefined;
  /** When set, render only that tab's content (TensorTonic-style brief). */
  tab?: ProblemStatementTab;
  /** Switch brief tab from in-content controls (e.g. Schema → ER Diagram). */
  onSelectTab?: (tab: ProblemStatementTab) => void;
  /** Extra Spec-tab content (paths, grade checks) rendered after schema. */
  specExtra?: React.ReactNode;
  /** Submissions tab body (owned by workspace). */
  submissionsSlot?: React.ReactNode;
  /** Heading for the submissions tab (default: Submissions). */
  submissionsHeading?: string;
  /** MinIO solution/ files (path → content). Prefer over problemStatement.solution write-up. */
  solutionFiles?: Record<string, string> | null;
  solutionEntrypoint?: string | null;
  solutionLoading?: boolean;
  solutionError?: string | null;
}

interface ProblemStatementData {
  incident?: string;
  situation?: string;
  overview?: string;
  yourTask?: string;
  yourTaskSteps?: string[];
  symptoms?: string[];
  hints?: string[];
  /** Setter-only design notes (markdown). Omitted for learners. */
  moat?: string;
  /** Learner-facing concept write-up (markdown). */
  theory?: string;
  /** Team setup / bring-up guide (markdown). Shown as the Guide tab. */
  guide?: string;
  solutionWriteup?: string;
  dbAccess?: string[];
  inputSchema?: Array<{ column: string; type: string }>;
  expectedOutput?: Array<{ column: string; description: string }>;
  /** Schema tab — relational tables as column/type grids (Databases labs). */
  schema?: ChallengeSchema;
  /** Data tab — schemas + a glance at distribution. */
  data?: {
    overview?: string;
    datasets?: Array<{
      name: string;
      env?: string;
      kind?: string;
      blurb?: string;
      distribution?: string;
      rowCount?: number;
      sizeBytes?: number;
      format?: string;
      schema?: Array<{ column: string; type: string }>;
    }>;
    testcases?: {
      run?: Array<{ name?: string; rows?: number; detail?: string }>;
      submit?: Array<{ name?: string; rows?: number; detail?: string }>;
    };
  };
  [key: string]: unknown;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function challengeGuideText(
  challenge: ChallengePublic | ChallengeFull | null | undefined,
): string {
  if (!challenge) return '';
  const guide = getPs(challenge).guide;
  return typeof guide === 'string' ? guide.trim() : '';
}

function columnLabel(col: SchemaColumn): string {
  return (col.name || col.column || '').trim();
}

function schemaLooksLikeShowspot(tables: SchemaTable[]): boolean {
  const names = new Set(tables.map((t) => t.name));
  return names.has('bookings') && names.has('shows') && names.has('customers');
}

export function getChallengeSchema(
  challenge: ChallengePublic | ChallengeFull | null | undefined,
): ChallengeSchema | null {
  if (!challenge) return null;
  const raw = getPs(challenge).schema;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const tables = Array.isArray(raw.tables) ? raw.tables : [];
  const usable = tables.filter(
    (t) => t && typeof t.name === 'string' && Array.isArray(t.columns) && t.columns.length > 0,
  );
  if (usable.length === 0) return null;
  return {
    overview: typeof raw.overview === 'string' ? raw.overview.trim() : undefined,
    tables: usable,
    relationships: Array.isArray(raw.relationships) ? raw.relationships : undefined,
  };
}

/** True when the brief should show a Schema tab. */
export function challengeHasSchemaTab(
  challenge: ChallengePublic | ChallengeFull | null | undefined,
): boolean {
  return getChallengeSchema(challenge) != null;
}

/** True when the brief should show an ER Diagram tab (ShowSpot Part A). */
export function challengeHasErmTab(
  challenge: ChallengePublic | ChallengeFull | null | undefined,
): boolean {
  const schema = getChallengeSchema(challenge);
  if (!schema?.tables?.length) return false;
  const relationships = Array.isArray(schema.relationships) ? schema.relationships : [];
  return relationships.length > 0 && schemaLooksLikeShowspot(schema.tables);
}

function getPs(challenge: ChallengePublic | ChallengeFull): ProblemStatementData {
  const full = challenge as ChallengeFull;
  const raw = full.problemStatement;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as ProblemStatementData;
      }
    } catch {
      return {};
    }
    return {};
  }
  return (typeof raw === 'object' && raw !== null
    ? raw
    : {}) as ProblemStatementData;
}

function isSolutionReadme(path: string): boolean {
  return /(^|\/)readme\.md$/i.test(path.replace(/^\/+/, ''));
}

function isSolutionSource(path: string): boolean {
  return /\.(py|go|ts|tsx|js|jsx|java|rs|sql|sh|yaml|yml)$/i.test(path);
}

function sortSolutionPaths(paths: string[], entrypoint?: string | null): string[] {
  const entry = (entrypoint || 'src/main.py').replace(/^\/+/, '');
  return [...paths].sort((a, b) => {
    const aReadme = isSolutionReadme(a);
    const bReadme = isSolutionReadme(b);
    if (aReadme && !bReadme) return -1;
    if (bReadme && !aReadme) return 1;
    if (a === entry) return -1;
    if (b === entry) return 1;
    if (a.startsWith('src/') && !b.startsWith('src/')) return -1;
    if (b.startsWith('src/') && !a.startsWith('src/')) return 1;
    return a.localeCompare(b);
  });
}

/** Pick what to show on the Solution tab. */
function pickSolutionDisplayPaths(
  paths: string[],
  entrypoint?: string | null,
): string[] {
  const sorted = sortSolutionPaths(paths, entrypoint);
  const rootReadme = sorted.find((p) => /^readme\.md$/i.test(p.replace(/^\/+/, '')));
  const hasSource = sorted.some(isSolutionSource);
  const hasPython = sorted.some((p) => /\.py$/i.test(p) || /(^|\/)python\//i.test(p));
  const withoutGo = (p: string) => !(hasPython && /(^|\/)go(\/|$)/i.test(p));

  // README-only packs: prefer language write-ups (e.g. python/README.md). A stub
  // root README alone used to hide the real HTTP code-lab solution.
  if (rootReadme && !hasSource) {
    const nested = sorted.filter(
      (p) => isSolutionReadme(p) && p.includes('/') && withoutGo(p),
    );
    if (nested.length) return nested;
    return [rootReadme];
  }

  // Code-lab packs: show README writeups + source. If Python is present, hide Go extras.
  return sorted.filter((p) => {
    if (!withoutGo(p)) return false;
    return isSolutionReadme(p) || isSolutionSource(p);
  });
}

/** Drop a leading "# Solution — Lab name" line. The Solution tab already names the section. */
function stripSolutionBanner(text: string): string {
  return text.replace(/^\uFEFF?\s*#\s+Solution\b[^\n]*(?:\r?\n)?/, '').replace(/^\s+/, '');
}

function formatDatasetRows(n: number): string {
  return n.toLocaleString('en-US');
}

function formatTestcaseCount(n: number): string {
  return n === 1 ? '1 testcase' : `${n} testcases`;
}

type TestcaseNote = { name: string; rows: number | null; detail: string };

function parseTestcaseGroup(raw: unknown): TestcaseNote[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
      const rec = item as { name?: unknown; rows?: unknown; detail?: unknown };
      const name = typeof rec.name === 'string' ? rec.name.trim() : '';
      const rows = typeof rec.rows === 'number' && Number.isFinite(rec.rows) ? rec.rows : null;
      const detail = typeof rec.detail === 'string' ? rec.detail.trim() : '';
      if (!name && rows == null && !detail) return null;
      return { name, rows, detail };
    })
    .filter((item): item is TestcaseNote => item != null);
}

function TestcasesBlock({
  run,
  submit,
}: {
  run: TestcaseNote[];
  submit: TestcaseNote[];
}): JSX.Element | null {
  if (run.length === 0 && submit.length === 0) return null;
  return (
    <section className="statement-section">
      <h4>Testcases</h4>
      <div className="statement-testcase-grid">
        {([
          ['Run', run],
          ['Submit', submit],
        ] as Array<[string, TestcaseNote[]]>).map(([label, cases]) => {
          if (cases.length === 0) return null;
          const totalRows = cases.reduce((sum, c) => sum + (c.rows ?? 0), 0);
          const allHaveRows = cases.every((c) => c.rows != null);
          return (
            <div key={label} className="statement-testcase-group">
              <h5>{label}</h5>
              <p className="statement-dataset-stats">
                {[
                  formatTestcaseCount(cases.length),
                  allHaveRows && totalRows > 0
                    ? `${formatDatasetRows(totalRows)} rows`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {cases.map((c, i) => (
                <div key={`${label}-${c.name || i}`} className="statement-testcase-item">
                  {c.name && <p className="statement-testcase-name">{c.name}</p>}
                  {cases.length > 1 && c.rows != null && (
                    <p className="statement-dataset-stats">
                      {formatDatasetRows(c.rows)} rows
                    </p>
                  )}
                  {c.detail && <p className="statement-caption">{c.detail}</p>}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ExpectedOutputBlock({
  columns,
}: {
  columns: Array<{ column: string; description: string }>;
}): JSX.Element | null {
  if (columns.length === 0) return null;
  return (
    <section className="statement-section">
      <h4>Expected output</h4>
      <div className="statement-table-wrap">
        <table className="statement-table">
          <thead>
            <tr>
              <th>Column</th>
              <th>Description</th>
            </tr>
          </thead>
          <tbody>
            {columns.map((col) => (
              <tr key={col.column}>
                <td className="statement-table-col">{col.column}</td>
                <td>{col.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function formatDatasetBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export default function ProblemStatement({
  challenge,
  tab,
  onSelectTab,
  specExtra,
  submissionsSlot,
  submissionsHeading = 'Submissions',
  solutionFiles,
  solutionEntrypoint,
  solutionLoading,
  solutionError,
}: ProblemStatementProps): JSX.Element | null {
  if (!challenge) return null;

  const blogRefs = blogReferencesForLab(challenge.id);
  const ps = getPs(challenge);
  const hasLegacyStructured = Boolean(ps.incident || ps.situation);
  const hasBatchStructured = Boolean(
    ps.overview || ps.yourTask || ps.yourTaskSteps?.length || (ps.symptoms && ps.symptoms.length),
  );
  const rawDescription = challenge.description?.trim() || '';
  const descriptionText = rawDescription
    .replace(new RegExp(`^#{1,2}\\s+${escapeRegExp(challenge.title)}\\s*\\n+`, 'i'), '')
    // Drop leading authoring PRE RUN blocks; keep Situation / Task / Spec.
    .replace(
      /^(?:\*\*PRE RUN:\*\*|PRE RUN:)[^\n]*(?:\n(?!\s*\*\*(?:SITUATION|YOUR TASK|SPEC|CONSTRAINTS|GOOD PRACTICES)\*\*)[^\n]*)*\n*/i,
      '',
    )
    .replace(/^\(Your lab namespace is already provisioned[^\n]*\)\s*/i, '')
    .trim();
  const hasDescription = !!descriptionText;
  const inputSchema = Array.isArray(ps.inputSchema) ? ps.inputSchema : [];
  const expectedOutput = Array.isArray(ps.expectedOutput) ? ps.expectedOutput : [];
  const dataOverview = typeof ps.data?.overview === 'string' ? ps.data.overview.trim() : '';
  const datasets = Array.isArray(ps.data?.datasets) ? ps.data.datasets : [];
  const runTestcases = parseTestcaseGroup(ps.data?.testcases?.run);
  const submitTestcases = parseTestcaseGroup(ps.data?.testcases?.submit);
  const hasTestcases = runTestcases.length > 0 || submitTestcases.length > 0;
  const solutionText = (
    (typeof ps.solution === 'string' && ps.solution.trim())
    || (typeof ps.solutionWriteup === 'string' && ps.solutionWriteup.trim())
    || ''
  );

  if (tab === 'guide') {
    const guideText = typeof ps.guide === 'string' ? ps.guide.trim() : '';
    return (
      <div className="statement statement--tab">
        <h2>Guide</h2>
        <p className="dim" style={{ fontSize: 12, margin: '4px 0 12px' }}>
          Team bring-up steps for this lab.
        </p>
        <hr className="statement-rule" aria-hidden="true" />
        {guideText ? (
          <MarkdownProse
            text={guideText}
            className="markdown-prose statement-description"
            plainCode
          />
        ) : (
          <div className="statement-empty">
            <p>No team setup guide for this lab yet.</p>
          </div>
        )}
      </div>
    );
  }

  if (tab === 'theory') {
    const theoryText = typeof ps.theory === 'string' ? ps.theory.trim() : '';
    return (
      <div className="statement statement--tab">
        <h2>Theory</h2>
        <hr className="statement-rule" aria-hidden="true" />
        {theoryText ? (
          <MarkdownProse
            text={theoryText}
            className="markdown-prose statement-description"
            plainCode
          />
        ) : (
          <div className="statement-empty">
            <p>No theory notes for this lab yet.</p>
            <p className="dim">
              Concepts for this challenge will show up here when published.
            </p>
          </div>
        )}
      </div>
    );
  }

  if (tab === 'solution') {
    const filePaths = solutionFiles ? Object.keys(solutionFiles) : [];
    const displayPaths = pickSolutionDisplayPaths(filePaths, solutionEntrypoint);
    const showFiles = displayPaths.length > 0;
    const solutionBody = stripSolutionBanner(solutionText);
    const showWriteup = Boolean(solutionBody) && !showFiles;
    return (
      <div className="statement statement--tab statement--solution">
        <h2>Solution</h2>
        <hr className="statement-rule" aria-hidden="true" />
        {solutionLoading && !showFiles ? (
          <p className="dim" style={{ fontSize: 13 }}>Loading reference solution…</p>
        ) : solutionError && !showFiles && !showWriteup ? (
          <div className="statement-empty">
            <p>{solutionError}</p>
          </div>
        ) : showFiles ? (
          <div className="statement-solution-files">
            {displayPaths.map((path) => {
              const raw = solutionFiles![path];
              const isMd = /\.md$/i.test(path);
              const body = isMd ? stripSolutionBanner(raw) : raw;
              return (
                <section key={path} className="statement-section statement-solution-file">
                  {isMd ? (
                    <MarkdownProse
                      text={body}
                      className="markdown-prose statement-solution"
                    />
                  ) : (
                    <>
                      <div className="statement-solution-file-toolbar">
                        <h4>{path}</h4>
                        <CodeCopyButton text={body} />
                      </div>
                      <ReadOnlyCodePane
                        path={path}
                        content={body}
                        className="statement-solution-code-pane"
                        expand
                      />
                    </>
                  )}
                </section>
              );
            })}
          </div>
        ) : showWriteup ? (
          <MarkdownProse
            text={solutionBody}
            className="markdown-prose statement-solution"
          />
        ) : (
          <div className="statement-empty">
            <p>Official solution is not published for this lab yet.</p>
            <p className="dim">
              Keep iterating in the editor — Submit grades against the golden expected set.
            </p>
          </div>
        )}
      </div>
    );
  }

  if (tab === 'submissions') {
    return (
      <div className="statement statement--tab">
        <h2>{submissionsHeading}</h2>
        <hr className="statement-rule" aria-hidden="true" />
        {submissionsSlot || (
          <p className="dim" style={{ fontSize: 13 }}>No submissions yet.</p>
        )}
      </div>
    );
  }

  if (tab === 'erm') {
    return (
      <div className="statement statement--tab">
        <h2>ER Diagram</h2>
        <hr className="statement-rule" aria-hidden="true" />
        <ShowspotErmDiagram embedded />
      </div>
    );
  }

  if (tab === 'schema') {
    const schemaDoc = getChallengeSchema(challenge);
    const tables = schemaDoc?.tables ?? [];
    const relationships = Array.isArray(schemaDoc?.relationships)
      ? schemaDoc!.relationships!.filter(
          (r) => r && typeof r.from === 'string' && typeof r.to === 'string',
        )
      : [];
    const showErmLink =
      relationships.length > 0 && schemaLooksLikeShowspot(tables) && Boolean(onSelectTab);
    return (
      <div className="statement statement--tab">
        <h2>Schema</h2>
        <hr className="statement-rule" aria-hidden="true" />
        {schemaDoc?.overview && (
          <p className="statement-overview" style={{ marginBottom: 16 }}>
            {schemaDoc.overview}
          </p>
        )}
        {showErmLink ? (
          <p className="schema-erm-link-wrap">
            <button
              type="button"
              className="schema-erm-link"
              onClick={() => onSelectTab?.('erm')}
            >
              Open ER diagram
            </button>
            <span className="schema-erm-link-hint">
              Opens the ER Diagram tab — how these tables connect
            </span>
          </p>
        ) : null}
        {tables.length === 0 ? (
          <div className="statement-empty">
            <p>No schema published for this lab yet.</p>
          </div>
        ) : (
          tables.map((table) => {
            const blurb = typeof table.blurb === 'string' ? table.blurb.trim() : '';
            const cols = table.columns
              .map((c) => ({
                label: columnLabel(c),
                type: (c.type || '').trim(),
                notes: typeof c.notes === 'string' ? c.notes.trim() : '',
              }))
              .filter((c) => c.label);
            const showNotes = cols.some((c) => c.notes);
            return (
              <section key={table.name} className="statement-section">
                <h4>
                  <code>{table.name}</code>
                </h4>
                {blurb && <p className="statement-caption">{blurb}</p>}
                {cols.length > 0 && (
                  <div className="statement-table-wrap">
                    <table className="statement-table">
                      <thead>
                        <tr>
                          <th>Column</th>
                          <th>Type</th>
                          {showNotes && <th>Notes</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {cols.map((col) => (
                          <tr key={`${table.name}.${col.label}`}>
                            <td className="statement-table-col">{col.label}</td>
                            <td className="statement-table-type">{col.type}</td>
                            {showNotes && <td>{col.notes}</td>}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            );
          })
        )}
        {relationships.length > 0 && (
          <section className="statement-section">
            <h4>Relationships</h4>
            <div className="statement-table-wrap">
              <table className="statement-table">
                <thead>
                  <tr>
                    <th>From</th>
                    <th>To</th>
                    <th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {relationships.map((rel) => (
                    <tr key={`${rel.from}->${rel.to}`}>
                      <td className="statement-table-col">
                        <code>{rel.from}</code>
                      </td>
                      <td className="statement-table-type">
                        <code>{rel.to}</code>
                      </td>
                      <td>{typeof rel.notes === 'string' ? rel.notes : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    );
  }

  if (tab === 'data') {
    const fallbackDatasets = datasets.length > 0
      ? datasets
      : inputSchema.length > 0
        ? [{ name: 'Input', schema: inputSchema }]
        : [];
    return (
      <div className="statement statement--tab">
        <h2>Data</h2>
        <hr className="statement-rule" aria-hidden="true" />
        {dataOverview && (
          <p className="statement-overview" style={{ marginBottom: 16 }}>{dataOverview}</p>
        )}
        {fallbackDatasets.length === 0 ? (
          <p className="dim" style={{ fontSize: 13 }}>
            No dataset notes for this lab — see the description for paths and grain.
          </p>
        ) : (
          fallbackDatasets.map((ds) => {
            const schema = Array.isArray(ds.schema) ? ds.schema : [];
            const dist = typeof ds.distribution === 'string' ? ds.distribution.trim() : '';
            const blurb = typeof ds.blurb === 'string' ? ds.blurb.trim() : '';
            const rowCount = typeof ds.rowCount === 'number' && Number.isFinite(ds.rowCount)
              ? ds.rowCount
              : null;
            const sizeBytes = typeof ds.sizeBytes === 'number' && Number.isFinite(ds.sizeBytes)
              ? ds.sizeBytes
              : null;
            const format = typeof ds.format === 'string' ? ds.format.trim() : '';
            const hasStats = rowCount != null || sizeBytes != null || Boolean(format);
            return (
              <section key={ds.name} className="statement-section">
                <h4>
                  {ds.name}
                  {ds.env && (
                    <>
                      {' '}
                      <code>{ds.env}</code>
                    </>
                  )}
                </h4>
                {hasStats && (
                  <p className="statement-dataset-stats">
                    {[
                      rowCount != null ? `${formatDatasetRows(rowCount)} rows` : null,
                      sizeBytes != null ? formatDatasetBytes(sizeBytes) : null,
                      format || null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
                {blurb && <p className="statement-caption">{blurb}</p>}
                {dist && <p className="statement-distribution">{dist}</p>}
                {schema.length > 0 && (
                  <div className="statement-table-wrap">
                    <table className="statement-table">
                      <thead>
                        <tr>
                          <th>Column</th>
                          <th>Type</th>
                        </tr>
                      </thead>
                      <tbody>
                        {schema.map((col) => (
                          <tr key={col.column}>
                            <td className="statement-table-col">{col.column}</td>
                            <td className="statement-table-type">{col.type}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            );
          })
        )}
        <ExpectedOutputBlock columns={expectedOutput} />
      </div>
    );
  }

  if (tab === 'spec') {
    return (
      <div className="statement statement--tab">
        <h2>Spec</h2>
        <hr className="statement-rule" aria-hidden="true" />

        <TestcasesBlock run={runTestcases} submit={submitTestcases} />

        {specExtra}

        {!hasTestcases && !specExtra && (
          <p className="dim" style={{ fontSize: 13 }}>
            No schema details — see README.md in the project workspace.
          </p>
        )}
      </div>
    );
  }

  // Description tab (or legacy full view when tab omitted)
  const showSchemaInline = !tab;

  return (
    <div className={`statement${tab ? ' statement--tab' : ''}`}>
      <h2>{challenge.title}</h2>
      <hr className="statement-rule" aria-hidden="true" />

      {hasDescription && (
        <MarkdownProse
          text={descriptionText}
          className="markdown-prose statement-description"
          plainCode
        />
      )}

      {hasBatchStructured ? (
        <>
          {!hasDescription && ps.overview && (
            <p className="statement-overview">{ps.overview}</p>
          )}

          {!hasDescription && Array.isArray(ps.symptoms) && ps.symptoms.length > 0 && (
            <section className="statement-section">
              <h4>Context</h4>
              <ul className="statement-prose-list">
                {ps.symptoms.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </section>
          )}

          {(ps.yourTaskSteps?.length || ps.yourTask) && (
            <section className="statement-section">
              <h4>Your task</h4>
              {ps.yourTaskSteps && ps.yourTaskSteps.length > 0 ? (
                <ol className="statement-task-list">
                  {ps.yourTaskSteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              ) : (
                <p>{ps.yourTask}</p>
              )}
            </section>
          )}

          {showSchemaInline && expectedOutput.length > 0 && (
            <section className="statement-section">
              <h4>Expected output</h4>
              <p className="statement-caption">
                Dataset: <span className="statement-dataset-name">daily_product_summary</span>
              </p>
              <div className="statement-table-wrap">
                <table className="statement-table">
                  <thead>
                    <tr>
                      <th>Column</th>
                      <th>Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    {expectedOutput.map((col) => (
                      <tr key={col.column}>
                        <td className="statement-table-col">{col.column}</td>
                        <td>{col.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      ) : hasLegacyStructured ? (
        <>
          {ps.incident && (
            <p><strong>Incident.</strong> {ps.incident}</p>
          )}
          {ps.situation && <p>{ps.situation}</p>}
          {Array.isArray(ps.dbAccess) && ps.dbAccess.length > 0 && (
            <div className="access">
              <h4>Access</h4>
              <ul>
                {ps.dbAccess.map((a, i) => (
                  <li key={i}><code>{a}</code></li>
                ))}
              </ul>
            </div>
          )}
        </>
      ) : !hasDescription ? (
        <p className="dim" style={{ fontSize: 13 }}>No problem statement available.</p>
      ) : null}

      {blogRefs.length > 0 ? (
        <section className="statement-section statement-blog-refs" aria-label="Blog references">
          <h4>References</h4>
          <ol className="statement-blog-refs-list">
            {blogRefs.map((ref) => (
              <li key={ref.slug}>
                <a
                  href={ref.href}
                  className="statement-blog-refs-link"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {ref.title}
                </a>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}
