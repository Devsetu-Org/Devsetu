import React, { useCallback, useEffect, useRef, useState } from 'react';
import MonacoEditor, { loader } from '@monaco-editor/react';
import type { editor as MonacoEditorNS } from 'monaco-editor';
import type * as Monaco from 'monaco-editor';
import { readK8sFile, saveK8sFile } from '../services/workspaceApi';

loader.config({ paths: { vs: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.52.0/min/vs' } });

const THEME_NAME = 'devlabs-sql-dark';
const DEFAULT_ANSWER_PATH = 'answers/query.sql';
const AUTOSAVE_MS = 800;

const QUERY_STARTER = `-- Lab database is already open in the Terminal tab (psql).
-- Try there first:
--   \\dt
--   \\d bookings
--   SELECT * FROM bookings LIMIT 5;
--
-- Write your final query below. It autosaves to ~/answers/query.sql.
-- Submit runs that file.

`;

const SCHEMA_STARTER = `-- Empty public schema — write CREATE TABLE DDL below.
-- Apply with:  psql -f ~/answers/schema.sql
-- Submit re-runs this file on a clean schema.

`;

function defineTheme(monaco: typeof Monaco): void {
  monaco.editor.defineTheme(THEME_NAME, {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '4a5273', fontStyle: 'italic' },
      { token: 'keyword', foreground: '38bdf8' },
      { token: 'string', foreground: '6ee7b7' },
      { token: 'number', foreground: 'fb923c' },
      { token: 'operator', foreground: '98a2c2' },
    ],
    colors: {
      'editor.background': '#000000',
      'editor.foreground': '#eef0ff',
      'editor.lineHighlightBackground': '#0a0a0a',
      'editor.selectionBackground': '#222222',
      'editorCursor.foreground': '#34d399',
      'editorLineNumber.foreground': '#444444',
      'editorLineNumber.activeForeground': '#888888',
    },
  });
}

export interface SqlAnswerEditorProps {
  sessionId: string;
  labReady: boolean;
  /** Primary answer file (default answers/query.sql). */
  primaryPath?: string;
  /** Second answer file for labs that need two queries (e.g. payments + seats). */
  secondPath?: string | null;
}

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

function starterFor(path: string): string {
  if (path.endsWith('schema.sql')) return SCHEMA_STARTER;
  return QUERY_STARTER;
}

export default function SqlAnswerEditor({
  sessionId,
  labReady,
  primaryPath = DEFAULT_ANSWER_PATH,
  secondPath = null,
}: SqlAnswerEditorProps): JSX.Element {
  const [activePath, setActivePath] = useState(primaryPath);
  const [buffers, setBuffers] = useState<Record<string, string>>({
    [primaryPath]: starterFor(primaryPath),
  });
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const loadedRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const editorRef = useRef<MonacoEditorNS.IStandaloneCodeEditor | null>(null);

  const paths = secondPath ? [primaryPath, secondPath] : [primaryPath];

  useEffect(() => {
    if (!labReady || !sessionId || loadedRef.current) return;
    let cancelled = false;
    loadedRef.current = true;
    void (async () => {
      const next: Record<string, string> = { [primaryPath]: starterFor(primaryPath) };
      for (const path of paths) {
        try {
          const content = await readK8sFile(sessionId, path);
          if (content.trim()) next[path] = content;
          else if (path !== primaryPath) next[path] = '-- Second query\n\n';
        } catch {
          if (path !== primaryPath) next[path] = '-- Second query\n\n';
        }
      }
      if (!cancelled) setBuffers(next);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once when ready
  }, [labReady, sessionId, secondPath, primaryPath]);

  const persist = useCallback(
    async (path: string, content: string) => {
      if (!labReady || !sessionId) return;
      setSaveState('saving');
      setSaveError(null);
      try {
        await saveK8sFile(sessionId, path, content);
        setSaveState('saved');
      } catch (e) {
        setSaveState('error');
        setSaveError(e instanceof Error ? e.message : 'Could not save');
      }
    },
    [labReady, sessionId],
  );

  const scheduleSave = useCallback(
    (path: string, content: string) => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        void persist(path, content);
      }, AUTOSAVE_MS);
    },
    [persist],
  );

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    [],
  );

  function handleChange(value: string | undefined): void {
    const content = value ?? '';
    setBuffers((prev) => ({ ...prev, [activePath]: content }));
    scheduleSave(activePath, content);
  }

  function handleMount(editor: MonacoEditorNS.IStandaloneCodeEditor, monaco: typeof Monaco): void {
    editorRef.current = editor;
    defineTheme(monaco);
    monaco.editor.setTheme(THEME_NAME);
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
      void persist(activePath, buffers[activePath] ?? '');
    });
  }

  const statusLabel =
    !labReady
      ? 'Waiting for machine…'
      : saveState === 'saving'
        ? 'Saving…'
        : saveState === 'saved'
          ? `Saved · ~/${activePath}`
          : saveState === 'error'
            ? saveError || 'Save failed'
            : `~/${activePath}`;

  return (
    <div className="sql-answer-editor">
      <div className="sql-answer-editor-bar">
        <div className="sql-answer-editor-tabs" role="tablist" aria-label="SQL answer files">
          {paths.map((path) => (
            <button
              key={path}
              type="button"
              role="tab"
              aria-selected={activePath === path}
              className={`sql-answer-editor-tab${activePath === path ? ' active' : ''}`}
              onClick={() => setActivePath(path)}
            >
              {path.split('/').pop()}
            </button>
          ))}
        </div>
        <span
          className={`sql-answer-editor-status${saveState === 'error' ? ' is-error' : ''}`}
          title={statusLabel}
        >
          {statusLabel}
        </span>
      </div>
      <div className="sql-answer-editor-body">
        <MonacoEditor
          key={activePath}
          language="sql"
          theme={THEME_NAME}
          value={buffers[activePath] ?? ''}
          onChange={handleChange}
          onMount={handleMount}
          options={{
            fontSize: 13,
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            wordWrap: 'on',
            lineNumbers: 'on',
            renderLineHighlight: 'line',
            padding: { top: 12, bottom: 12 },
            automaticLayout: true,
            tabSize: 2,
          }}
        />
      </div>
    </div>
  );
}

/** Linux Databases SQL fluency labs (db-* packs). ER-only optional labs stay Investigation + file. */
export function isSqlFluencyLab(
  challenge: { id?: string; category?: string | null; sandboxType?: string | null } | null | undefined,
): boolean {
  if (!challenge) return false;
  if (String(challenge.sandboxType || '') !== 'linux') return false;
  if (String(challenge.category || '').toLowerCase() !== 'databases') return false;
  const id = String(challenge.id || '');
  if (id === 'db-opt-01-er-model-quickcart') return false;
  return id.startsWith('db-');
}

/** Primary SQL answer path for the SQL tab (DDL labs use schema.sql). */
export function sqlAnswerPrimaryPath(challengeId: string): string {
  if (challengeId === 'db-opt-02-ddl-quickcart') return 'answers/schema.sql';
  return DEFAULT_ANSWER_PATH;
}
