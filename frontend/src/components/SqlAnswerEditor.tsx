import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import MonacoEditor, { loader } from '@monaco-editor/react';
import type { editor as MonacoEditorNS } from 'monaco-editor';
import type * as Monaco from 'monaco-editor';
import { saveK8sFile } from '../services/workspaceApi';

loader.config({ paths: { vs: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.52.0/min/vs' } });

const THEME_NAME = 'devlabs-sql-dark';
const DEFAULT_ANSWER_PATH = 'answers/query.sql';
const AUTOSAVE_MS = 400;
const MACHINE_SYNC_MS = 600;
const STORAGE_PREFIX = 'devlabs-sql-scratch:';

const QUERY_STARTER = `-- Write your final query below.
-- This editor is a local scratch pad — it is not a file on the lab machine.
-- Try ideas in the Terminal (psql); Submit grades what is in this tab.

`;

const SCHEMA_STARTER = `-- Write CREATE TABLE DDL below.
-- This editor is a local scratch pad — Submit applies what is here.

`;

const WRITES_STARTER = `-- Write your UPDATE statements below.
-- This editor is a local scratch pad — Submit applies what is here.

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

function storageKey(challengeId: string, path: string): string {
  return `${STORAGE_PREFIX}${challengeId}:${path}`;
}

function readLocal(challengeId: string, path: string, fallback: string): string {
  if (!challengeId || typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(storageKey(challengeId, path));
    if (raw != null) return raw;
  } catch {
    /* private mode / quota */
  }
  return fallback;
}

function writeLocal(challengeId: string, path: string, content: string): void {
  if (!challengeId || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey(challengeId, path), content);
  } catch {
    /* ignore */
  }
}

function starterFor(path: string): string {
  if (path.endsWith('schema.sql')) return SCHEMA_STARTER;
  if (path.endsWith('writes.sql')) return WRITES_STARTER;
  return QUERY_STARTER;
}

function labelFor(path: string): string {
  return path.split('/').pop() || path;
}

export interface SqlAnswerEditorProps {
  challengeId: string;
  sessionId: string;
  labReady: boolean;
  /** Logical answer name used at Submit (default answers/query.sql). */
  primaryPath?: string;
  /** Second answer for labs that need two queries. */
  secondPath?: string | null;
}

export type SqlAnswerEditorHandle = {
  /** Push scratch buffers to the lab machine so grade.sh can read them. */
  flushToMachine: () => Promise<void>;
};

type SaveState = 'idle' | 'saved' | 'syncing' | 'synced' | 'error';

const SqlAnswerEditor = forwardRef<SqlAnswerEditorHandle, SqlAnswerEditorProps>(
  function SqlAnswerEditor(
    {
      challengeId,
      sessionId,
      labReady,
      primaryPath = DEFAULT_ANSWER_PATH,
      secondPath = null,
    },
    ref,
  ): JSX.Element {
    const paths = useMemo(
      () => (secondPath ? [primaryPath, secondPath] : [primaryPath]),
      [primaryPath, secondPath],
    );

    const initialBuffers = useCallback((): Record<string, string> => {
      const next: Record<string, string> = {};
      for (const path of paths) {
        const fallback = path === primaryPath ? starterFor(path) : '-- Second query\n\n';
        next[path] = readLocal(challengeId, path, fallback);
      }
      return next;
    }, [challengeId, paths, primaryPath]);

    const [activePath, setActivePath] = useState(primaryPath);
    const [buffers, setBuffers] = useState<Record<string, string>>(() => initialBuffers());
    const [saveState, setSaveState] = useState<SaveState>('idle');
    const [saveError, setSaveError] = useState<string | null>(null);
    const buffersRef = useRef(buffers);
    const localTimerRef = useRef<number | null>(null);
    const syncTimerRef = useRef<number | null>(null);
    const editorRef = useRef<MonacoEditorNS.IStandaloneCodeEditor | null>(null);
    const challengeRef = useRef(challengeId);
    const syncedSessionRef = useRef<string | null>(null);

    buffersRef.current = buffers;

    // Reload scratch when the lab (or answer files) change — never from the machine.
    useEffect(() => {
      challengeRef.current = challengeId;
      syncedSessionRef.current = null;
      setActivePath(primaryPath);
      setBuffers(initialBuffers());
      setSaveState('idle');
      setSaveError(null);
    }, [challengeId, primaryPath, secondPath, initialBuffers]);

    const syncToMachine = useCallback(async () => {
      if (!labReady || !sessionId || sessionId.startsWith('pending-')) return;
      setSaveState('syncing');
      setSaveError(null);
      try {
        const current = buffersRef.current;
        for (const path of paths) {
          await saveK8sFile(sessionId, path, current[path] ?? '');
        }
        setSaveState('synced');
      } catch (e) {
        setSaveState('error');
        setSaveError(e instanceof Error ? e.message : 'Could not sync for Submit');
        throw e;
      }
    }, [labReady, sessionId, paths]);

    useImperativeHandle(
      ref,
      () => ({
        flushToMachine: async () => {
          if (localTimerRef.current) {
            window.clearTimeout(localTimerRef.current);
            localTimerRef.current = null;
          }
          if (syncTimerRef.current) {
            window.clearTimeout(syncTimerRef.current);
            syncTimerRef.current = null;
          }
          // Persist latest buffer locally first.
          const current = buffersRef.current;
          for (const path of paths) {
            writeLocal(challengeRef.current, path, current[path] ?? '');
          }
          await syncToMachine();
        },
      }),
      [paths, syncToMachine],
    );

    const scheduleLocalSave = useCallback(
      (path: string, content: string) => {
        if (localTimerRef.current) window.clearTimeout(localTimerRef.current);
        localTimerRef.current = window.setTimeout(() => {
          writeLocal(challengeRef.current, path, content);
          setSaveState((prev) => (prev === 'syncing' ? prev : 'saved'));
        }, AUTOSAVE_MS);
      },
      [],
    );

    const scheduleMachineSync = useCallback(() => {
      if (!labReady) return;
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = window.setTimeout(() => {
        void syncToMachine().catch(() => undefined);
      }, MACHINE_SYNC_MS);
    }, [labReady, syncToMachine]);

    // When the machine comes up, push current scratch once (do not pull/overwrite).
    useEffect(() => {
      if (!labReady || !sessionId || sessionId.startsWith('pending-')) return;
      if (syncedSessionRef.current === sessionId) return;
      syncedSessionRef.current = sessionId;
      void syncToMachine().catch(() => {
        syncedSessionRef.current = null;
      });
    }, [labReady, sessionId, syncToMachine]);

    useEffect(
      () => () => {
        if (localTimerRef.current) window.clearTimeout(localTimerRef.current);
        if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
      },
      [],
    );

    function handleChange(value: string | undefined): void {
      const content = value ?? '';
      setBuffers((prev) => ({ ...prev, [activePath]: content }));
      scheduleLocalSave(activePath, content);
      scheduleMachineSync();
    }

    function handleMount(editor: MonacoEditorNS.IStandaloneCodeEditor, monaco: typeof Monaco): void {
      editorRef.current = editor;
      defineTheme(monaco);
      monaco.editor.setTheme(THEME_NAME);
      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
        const content = buffersRef.current[activePath] ?? '';
        writeLocal(challengeRef.current, activePath, content);
        setSaveState('saved');
        if (labReady) void syncToMachine().catch(() => undefined);
      });
    }

    const statusLabel =
      saveState === 'error'
        ? saveError || 'Save failed'
        : saveState === 'syncing'
          ? 'Saving…'
          : saveState === 'synced' || saveState === 'saved'
            ? 'Saved'
            : '';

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
                {labelFor(path)}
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
            key={`${challengeId}:${activePath}`}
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
  },
);

export default SqlAnswerEditor;

/** Linux Databases SQL fluency labs (db-* packs). ER-only optional labs stay Investigation + file. */
export function isSqlFluencyLab(
  challenge: { id?: string; category?: string | null; sandboxType?: string | null } | null | undefined,
): boolean {
  if (!challenge) return false;
  if (String(challenge.sandboxType || '') !== 'linux') return false;
  if (String(challenge.category || '').toLowerCase() !== 'databases') return false;
  const id = String(challenge.id || '');
  if (id === 'db-opt-01-er-model-quickcart') return false;
  // Open-ended Maple DDL practice — create/validate in the terminal, not the SQL tab.
  if (id === 'db-opt-02-ddl-quickcart') return false;
  // Orientation is Investigation-only — explore in psql, no SQL answer file.
  if (id === 'db-00-orient-in-the-booking-data') return false;
  return id.startsWith('db-');
}

/** Logical primary answer name for the SQL tab (DDL / write labs use other files). */
export function sqlAnswerPrimaryPath(challengeId: string): string {
  if (challengeId === 'db-10-cte-readable-complex-query') return 'answers/writes.sql';
  return DEFAULT_ANSWER_PATH;
}
