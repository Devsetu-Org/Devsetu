/**
 * Thin Monaco ↔ ZubanLS client for code-labs.
 * Diagnostics via markers; completion + hover via Monaco providers.
 */

import { useCallback, useEffect, useRef } from 'react';
import type { editor as MonacoEditorNS } from 'monaco-editor';
import type * as Monaco from 'monaco-editor';
import { codeLabLspWebSocketUrl } from '../services/codeLabLspApi';

const ROOT_URI = 'file:///workspace';
const OWNER = 'zuban-lsp';

type JsonRpc = {
  jsonrpc?: string;
  id?: number | string;
  method?: string;
  params?: unknown;
  result?: unknown;
  error?: unknown;
};

export type ZubanLspConnectionState = 'idle' | 'connecting' | 'ready' | 'error';

function toUri(path: string): string {
  const clean = path.replace(/^\/+/, '');
  return `${ROOT_URI}/${clean}`;
}

function pathFromUri(uri: string): string | null {
  if (uri.startsWith(`${ROOT_URI}/`)) return uri.slice(`${ROOT_URI}/`.length);
  // Monaco models from path= prop look like file:///match-service/db.py
  try {
    const u = new URL(uri);
    const p = u.pathname.replace(/^\/+/, '');
    return p || null;
  } catch {
    return null;
  }
}

function relPathFromModel(model: { uri: { path: string; toString: () => string } }): string | null {
  const fromUri = pathFromUri(model.uri.toString());
  if (fromUri) return fromUri.replace(/^workspace\//, '');
  const p = model.uri.path.replace(/^\/+/, '');
  return p || null;
}

/** Same file, allowing a workspace prefix. Empty paths never match. */
function sameDocPath(a: string, b: string): boolean {
  const norm = (p: string) => p.replace(/^\/+/, '').replace(/^workspace\//, '');
  const x = norm(a);
  const y = norm(b);
  if (!x || !y) return false;
  return x === y || x.endsWith(`/${y}`) || y.endsWith(`/${x}`);
}

function severityToMonaco(
  monaco: typeof Monaco,
  severity: number | undefined,
): Monaco.MarkerSeverity {
  // LSP: 1 Error, 2 Warning, 3 Info, 4 Hint
  if (severity === 1) return monaco.MarkerSeverity.Error;
  if (severity === 2) return monaco.MarkerSeverity.Warning;
  if (severity === 3) return monaco.MarkerSeverity.Info;
  return monaco.MarkerSeverity.Hint;
}

export function useCodeLabZubanLsp(opts: {
  challengeId: string;
  enabled: boolean;
  files: Record<string, string>;
  activePath: string;
  onState?: (state: ZubanLspConnectionState, detail?: string) => void;
}): {
  bindEditor: (editor: MonacoEditorNS.IStandaloneCodeEditor, monaco: typeof Monaco) => void;
  notifyFileChange: (path: string, content: string) => void;
  dispose: () => void;
} {
  const editorRef = useRef<MonacoEditorNS.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<typeof Monaco | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reqIdRef = useRef(1);
  const pendingRef = useRef(new Map<number | string, {
    resolve: (v: unknown) => void;
    reject: (e: Error) => void;
  }>());
  const openDocsRef = useRef(new Set<string>());
  const versionRef = useRef(new Map<string, number>());
  /** Last text actually sent, so a hover or a second sync cannot re-check the same buffer. */
  const lastTextRef = useRef(new Map<string, string>());
  const disposedRef = useRef(false);
  /** True only after LSP initialize → initialized. Blocks didOpen/didChange until then. */
  const handshakeDoneRef = useRef(false);
  const bridgeReadyRef = useRef(false);
  const bridgeReadyWaitersRef = useRef<Array<() => void>>([]);
  const disposablesRef = useRef<Array<{ dispose: () => void }>>([]);
  const filesRef = useRef(opts.files);
  const activePathRef = useRef(opts.activePath);
  filesRef.current = opts.files;
  activePathRef.current = opts.activePath;

  const onStateRef = useRef(opts.onState);
  onStateRef.current = opts.onState;

  const setState = useCallback((state: ZubanLspConnectionState, detail?: string) => {
    onStateRef.current?.(state, detail);
  }, []);

  const send = useCallback((msg: object) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify(msg));
  }, []);

  const request = useCallback((method: string, params: unknown): Promise<unknown> => {
    const id = reqIdRef.current;
    reqIdRef.current += 1;
    return new Promise((resolve, reject) => {
      pendingRef.current.set(id, { resolve, reject });
      send({ jsonrpc: '2.0', id, method, params });
      window.setTimeout(() => {
        if (pendingRef.current.has(id)) {
          pendingRef.current.delete(id);
          reject(new Error(`LSP timeout: ${method}`));
        }
      }, 20_000);
    });
  }, [send]);

  const notify = useCallback((method: string, params: unknown) => {
    send({ jsonrpc: '2.0', method, params });
  }, [send]);

  const clearMarkers = useCallback(() => {
    const monaco = monacoRef.current;
    if (!monaco) return;
    for (const model of monaco.editor.getModels()) {
      monaco.editor.setModelMarkers(model, OWNER, []);
    }
  }, []);

  const openDocument = useCallback((path: string, content: string) => {
    if (!handshakeDoneRef.current) return;
    if (!path.endsWith('.py')) return;
    const uri = toUri(path);
    if (openDocsRef.current.has(path)) {
      if (lastTextRef.current.get(path) === content) return;
      const version = (versionRef.current.get(path) || 0) + 1;
      versionRef.current.set(path, version);
      lastTextRef.current.set(path, content);
      notify('textDocument/didChange', {
        textDocument: { uri, version },
        contentChanges: [{ text: content }],
      });
      return;
    }
    const version = (versionRef.current.get(path) || 0) + 1;
    versionRef.current.set(path, version);
    lastTextRef.current.set(path, content);
    openDocsRef.current.add(path);
    notify('textDocument/didOpen', {
      textDocument: {
        uri,
        languageId: 'python',
        version,
        text: content,
      },
    });
  }, [notify]);

  const openAllPythonDocs = useCallback(() => {
    const pyFiles = Object.entries(filesRef.current).filter(([p]) => p.endsWith('.py'));
    for (const [path, content] of pyFiles) openDocument(path, content);
    const active = activePathRef.current;
    if (active.endsWith('.py') && filesRef.current[active] != null) {
      openDocument(active, filesRef.current[active]);
    }
  }, [openDocument]);

  const ensureProviders = useCallback(() => {
    const monaco = monacoRef.current;
    if (!monaco) return;
    for (const d of disposablesRef.current) d.dispose();
    disposablesRef.current = [];

    const lspKindToMonaco = (kindNum: number): Monaco.languages.CompletionItemKind => {
      const K = monaco.languages.CompletionItemKind;
      // LSP CompletionItemKind → Monaco (common subset)
      switch (kindNum) {
        case 1: return K.Text;
        case 2: return K.Method;
        case 3: return K.Function;
        case 4: return K.Constructor;
        case 5: return K.Field;
        case 6: return K.Variable;
        case 7: return K.Class;
        case 8: return K.Interface;
        case 9: return K.Module;
        case 10: return K.Property;
        case 11: return K.Unit;
        case 12: return K.Value;
        case 13: return K.Enum;
        case 14: return K.Keyword;
        case 15: return K.Snippet;
        case 16: return K.Color;
        case 17: return K.File;
        case 18: return K.Reference;
        case 19: return K.Folder;
        case 20: return K.EnumMember;
        case 21: return K.Constant;
        case 22: return K.Struct;
        case 23: return K.Event;
        case 24: return K.Operator;
        case 25: return K.TypeParameter;
        default: return K.Variable;
      }
    };

    const flushModelToLsp = (model: MonacoEditorNS.ITextModel): string | null => {
      const path = relPathFromModel(model);
      if (!path || !path.endsWith('.py')) return null;
      // Completion/hover often fire before React onChange → didChange. Sync the
      // live Monaco buffer first or Zuban answers against a stale doc (empty list).
      openDocument(path, model.getValue());
      return path;
    };

    disposablesRef.current.push(
      monaco.languages.registerCompletionItemProvider('python', {
        triggerCharacters: ['.', '(', '[', ',', ' ', '@'],
        provideCompletionItems: async (model, position) => {
          const path = flushModelToLsp(model);
          if (!path) return { suggestions: [] };
          try {
            const result = await request('textDocument/completion', {
              textDocument: { uri: toUri(path) },
              position: { line: position.lineNumber - 1, character: position.column - 1 },
            }) as { items?: Array<Record<string, unknown>> } | Array<Record<string, unknown>> | null;
            const items = Array.isArray(result) ? result : (result?.items || []);
            const word = model.getWordUntilPosition(position);
            const defaultRange = {
              startLineNumber: position.lineNumber,
              endLineNumber: position.lineNumber,
              startColumn: word.startColumn,
              endColumn: word.endColumn,
            };
            const suggestions = items.slice(0, 100).map((item, index) => {
              const labelRaw = item.label;
              const label = typeof labelRaw === 'string'
                ? labelRaw
                : String((labelRaw as { label?: string } | undefined)?.label || '');
              const kindNum = typeof item.kind === 'number' ? item.kind : 6;
              const textEdit = item.textEdit as {
                newText?: string;
                range?: {
                  start: { line: number; character: number };
                  end: { line: number; character: number };
                };
              } | undefined;
              const insertText = String(
                textEdit?.newText
                || item.insertText
                || label,
              );
              const range = textEdit?.range
                ? {
                    startLineNumber: textEdit.range.start.line + 1,
                    startColumn: textEdit.range.start.character + 1,
                    endLineNumber: textEdit.range.end.line + 1,
                    endColumn: textEdit.range.end.character + 1,
                  }
                : defaultRange;
              return {
                label,
                kind: lspKindToMonaco(kindNum),
                insertText,
                range,
                sortText: item.sortText ? String(item.sortText) : String(index).padStart(4, '0'),
                detail: item.detail ? String(item.detail) : undefined,
                filterText: item.filterText ? String(item.filterText) : label,
              };
            });
            return { suggestions };
          } catch {
            return { suggestions: [] };
          }
        },
      }),
    );

    disposablesRef.current.push(
      monaco.languages.registerHoverProvider('python', {
        provideHover: async (model, position) => {
          const path = flushModelToLsp(model);
          if (!path) return null;
          try {
            const result = await request('textDocument/hover', {
              textDocument: { uri: toUri(path) },
              position: { line: position.lineNumber - 1, character: position.column - 1 },
            }) as { contents?: unknown } | null;
            if (!result?.contents) return null;
            const contents = result.contents;
            let value = '';
            if (typeof contents === 'string') value = contents;
            else if (Array.isArray(contents)) {
              value = contents.map((c) => (typeof c === 'string' ? c : (c as { value?: string }).value || '')).join('\n\n');
            } else if (typeof contents === 'object' && contents && 'value' in (contents as object)) {
              value = String((contents as { value: string }).value || '');
            }
            if (!value) return null;
            return { contents: [{ value }] };
          } catch {
            return null;
          }
        },
      }),
    );
  }, [openDocument, request]);

  const handleMessage = useCallback((raw: MessageEvent) => {
    let msg: JsonRpc;
    try {
      msg = JSON.parse(String(raw.data)) as JsonRpc;
    } catch {
      return;
    }

    if (msg.method === '$/devsetu/ready') {
      // Bridge only — do NOT send didOpen/didChange until after LSP initialized.
      bridgeReadyRef.current = true;
      const waiters = bridgeReadyWaitersRef.current.splice(0);
      for (const w of waiters) w();
      return;
    }
    if (msg.method === '$/devsetu/error') {
      const message = (msg.params as { message?: string } | undefined)?.message || 'LSP error';
      setState('error', message);
      return;
    }
    if (msg.method === '$/devsetu/exit') {
      setState('error', 'Language server exited');
      return;
    }

    if (msg.id != null && pendingRef.current.has(msg.id)) {
      const pending = pendingRef.current.get(msg.id)!;
      pendingRef.current.delete(msg.id);
      if (msg.error) pending.reject(new Error(JSON.stringify(msg.error)));
      else pending.resolve(msg.result);
      return;
    }

    if (msg.method === 'textDocument/publishDiagnostics') {
      const monaco = monacoRef.current;
      if (!monaco) return;
      const params = msg.params as {
        uri?: string;
        diagnostics?: Array<{
          range: { start: { line: number; character: number }; end: { line: number; character: number } };
          message: string;
          severity?: number;
          source?: string;
        }>;
      };
      const path = params.uri ? pathFromUri(params.uri)?.replace(/^workspace\//, '') : null;
      if (!path) return;
      const markers = (params.diagnostics || []).map((d) => ({
        severity: severityToMonaco(monaco, d.severity),
        message: d.message,
        startLineNumber: d.range.start.line + 1,
        startColumn: d.range.start.character + 1,
        endLineNumber: d.range.end.line + 1,
        endColumn: Math.max(d.range.end.character + 1, d.range.start.character + 2),
        source: d.source || 'zuban',
      }));
      // Only the model for this file. A result for another open file used to
      // fall through onto the visible editor and wipe its underlines.
      const models = monaco.editor.getModels().filter((m) => {
        const fp = relPathFromModel(m);
        return fp != null && sameDocPath(fp, path);
      });
      for (const target of models) monaco.editor.setModelMarkers(target, OWNER, markers);
      return;
    }

    // Reply to server requests we don't handle
    if (msg.id != null && msg.method) {
      send({ jsonrpc: '2.0', id: msg.id, result: null });
    }
  }, [send, setState]);

  const connect = useCallback(async () => {
    if (disposedRef.current || !opts.enabled || !opts.challengeId) return;
    setState('connecting');
    handshakeDoneRef.current = false;
    bridgeReadyRef.current = false;
    openDocsRef.current.clear();
    versionRef.current.clear();
    lastTextRef.current.clear();
    bridgeReadyWaitersRef.current = [];

    const ws = new WebSocket(codeLabLspWebSocketUrl(opts.challengeId));
    wsRef.current = ws;
    ws.addEventListener('message', handleMessage);
    ws.addEventListener('error', () => setState('error', 'WebSocket error'));
    ws.addEventListener('close', () => {
      handshakeDoneRef.current = false;
      bridgeReadyRef.current = false;
      if (!disposedRef.current && opts.enabled) setState('error', 'Disconnected');
    });

    // Register before open so a fast $/devsetu/ready cannot be missed.
    const bridgeReadyPromise = new Promise<void>((resolve, reject) => {
      const t = window.setTimeout(() => reject(new Error('Language server bridge timeout')), 60_000);
      const done = (): void => {
        window.clearTimeout(t);
        resolve();
      };
      if (bridgeReadyRef.current) done();
      else bridgeReadyWaitersRef.current.push(done);
    });

    await new Promise<void>((resolve, reject) => {
      const t = window.setTimeout(() => reject(new Error('WebSocket open timeout')), 30_000);
      ws.addEventListener('open', () => {
        window.clearTimeout(t);
        resolve();
      }, { once: true });
      ws.addEventListener('error', () => {
        window.clearTimeout(t);
        reject(new Error('WebSocket failed'));
      }, { once: true });
    });

    await bridgeReadyPromise;
    if (disposedRef.current) return;

    // LSP initialize — pythonExecutable for site-packages (psycopg2) inside the image
    await request('initialize', {
      processId: null,
      rootUri: ROOT_URI,
      rootPath: '/workspace',
      capabilities: {
        textDocument: {
          synchronization: { didOpen: true, didChange: true, didClose: true },
          publishDiagnostics: {},
          completion: { completionItem: { snippetSupport: false } },
          hover: { contentFormat: ['markdown', 'plaintext'] },
        },
        workspace: { workspaceFolders: true },
      },
      // Do not set pythonExecutable: pointing at /usr/local/bin/python3 makes
      // Zuban miss user/site stubs for psycopg2 ("Library stubs not installed").
      // Default env discovery finds the image's psycopg2 + types-psycopg2.
      initializationOptions: {
        diagnosticMode: 'open-files-only',
        typeCheckingMode: 'default',
      },
      workspaceFolders: [{ uri: ROOT_URI, name: 'workspace' }],
    });
    notify('initialized', {});
    handshakeDoneRef.current = true;
    ensureProviders();
    openAllPythonDocs();
    setState('ready');
  }, [
    ensureProviders,
    handleMessage,
    notify,
    openAllPythonDocs,
    opts.challengeId,
    opts.enabled,
    request,
    setState,
  ]);

  const dispose = useCallback(() => {
    disposedRef.current = true;
    handshakeDoneRef.current = false;
    bridgeReadyRef.current = false;
    bridgeReadyWaitersRef.current = [];
    for (const d of disposablesRef.current) d.dispose();
    disposablesRef.current = [];
    clearMarkers();
    try {
      wsRef.current?.close();
    } catch {
      /* noop */
    }
    wsRef.current = null;
    for (const [, p] of pendingRef.current) p.reject(new Error('disposed'));
    pendingRef.current.clear();
    setState('idle');
  }, [clearMarkers, setState]);

  const bindEditor = useCallback((editor: MonacoEditorNS.IStandaloneCodeEditor, monaco: typeof Monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    // Open Workspace often finishes LSP handshake before Monaco mounts.
    // ensureProviders() no-ops without monacoRef — register now so completions work
    // without requiring an LSP off/on toggle.
    if (opts.enabled && handshakeDoneRef.current) {
      ensureProviders();
      openAllPythonDocs();
    }
  }, [ensureProviders, openAllPythonDocs, opts.enabled]);

  const notifyFileChange = useCallback((path: string, content: string) => {
    if (!opts.enabled || !handshakeDoneRef.current) return;
    openDocument(path, content);
  }, [openDocument, opts.enabled]);

  useEffect(() => {
    disposedRef.current = false;
    if (!opts.enabled) {
      dispose();
      disposedRef.current = false;
      return undefined;
    }
    void connect().catch((err: unknown) => {
      if (disposedRef.current) return;
      setState('error', err instanceof Error ? err.message : String(err));
    });
    return () => {
      dispose();
      disposedRef.current = false;
    };
  }, [opts.enabled, opts.challengeId]); // eslint-disable-line react-hooks/exhaustive-deps -- connect/dispose intentionally gated

  // Keep the open tab in sync after a reset or a tab change. Edits already
  // go out through notifyFileChange; never push a saved copy over a buffer
  // the editor has already moved past, or the syntax underline blinks.
  useEffect(() => {
    if (!opts.enabled || !handshakeDoneRef.current) return;
    const path = opts.activePath;
    const content = opts.files[path];
    if (!path.endsWith('.py') || content == null) return;
    const model = editorRef.current?.getModel();
    const modelPath = model ? relPathFromModel(model) : null;
    if (model && modelPath && sameDocPath(modelPath, path)) {
      const live = model.getValue();
      if (live !== content) {
        openDocument(path, live);
        return;
      }
    }
    openDocument(path, content);
  }, [opts.activePath, opts.enabled, opts.files, openDocument]);

  return { bindEditor, notifyFileChange, dispose };
}
