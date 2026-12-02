'use strict';

/**
 * WebSocket ↔ Zuban stdio bridge for code-lab Monaco.
 *
 * Path: /ws/code-lab-lsp?token=&challengeId=
 * Each WS text frame is one JSON-RPC message (no Content-Length). The bridge
 * frames/unframes Content-Length for `zuban server` on kubectl exec.
 */

import type { IncomingMessage } from 'http';
import type { ChildProcessWithoutNullStreams } from 'child_process';
import type { ObservabilityWebSocket } from '../types/ws';

const { verifyToken } = require('../auth/jwt');
const { sanitizeOwner } = require('../workspace/workspaceStore');
const codeLabLsp = require('../workspace/codeLabLsp');

function parseQuery(req: IncomingMessage): URLSearchParams {
  try {
    return new URL(req.url || '', `http://${(req.headers as Record<string, string>).host}`).searchParams;
  } catch {
    return new URLSearchParams();
  }
}

function send(ws: ObservabilityWebSocket, data: string | Buffer): void {
  if (ws.readyState === ws.OPEN) {
    try {
      ws.send(data);
    } catch {
      /* socket dead */
    }
  }
}

function sendJson(ws: ObservabilityWebSocket, obj: unknown): void {
  send(ws, JSON.stringify(obj));
}

function encodeLsp(msg: object): Buffer {
  const body = Buffer.from(JSON.stringify(msg), 'utf8');
  const header = Buffer.from(`Content-Length: ${body.length}\r\n\r\n`, 'utf8');
  return Buffer.concat([header, body]);
}

type FrameParser = {
  push: (chunk: Buffer) => object[];
};

function createFrameParser(): FrameParser {
  let buf = Buffer.alloc(0);
  return {
    push(chunk: Buffer): object[] {
      buf = Buffer.concat([buf, chunk]);
      const out: object[] = [];
      while (true) {
        const sep = buf.indexOf('\r\n\r\n');
        if (sep < 0) break;
        const header = buf.slice(0, sep).toString('utf8');
        const match = /Content-Length:\s*(\d+)/i.exec(header);
        if (!match) {
          // Resync: drop one byte
          buf = buf.slice(1);
          continue;
        }
        const length = parseInt(match[1], 10);
        const start = sep + 4;
        if (buf.length < start + length) break;
        const body = buf.slice(start, start + length).toString('utf8');
        buf = buf.slice(start + length);
        try {
          out.push(JSON.parse(body));
        } catch {
          /* ignore malformed */
        }
      }
      return out;
    },
  };
}

function ownerFromToken(token: string | null): string | null {
  if (!token) return null;
  const payload = verifyToken(token) as { sub?: string; userId?: string; id?: string } | null;
  if (!payload) return null;
  return sanitizeOwner(payload.sub || payload.userId || payload.id || '') || null;
}

function handleConnection(ws: ObservabilityWebSocket, req: IncomingMessage): void {
  const q = parseQuery(req);
  const token = q.get('token');
  const challengeId = q.get('challengeId') || '';
  const userId = ownerFromToken(token);

  if (!userId) {
    sendJson(ws, { jsonrpc: '2.0', method: '$/devsetu/error', params: { message: 'unauthenticated' } });
    ws.close();
    return;
  }
  if (!challengeId) {
    sendJson(ws, { jsonrpc: '2.0', method: '$/devsetu/error', params: { message: 'challengeId required' } });
    ws.close();
    return;
  }

  let child: ChildProcessWithoutNullStreams | null = null;
  let closed = false;
  const parser = createFrameParser();

  const closeAll = (): void => {
    if (closed) return;
    closed = true;
    try {
      child?.kill('SIGTERM');
    } catch {
      /* noop */
    }
    if (ws.readyState === ws.OPEN) ws.close();
  };

  void (async () => {
    try {
      const spawned = await codeLabLsp.spawnZubanServer(userId, challengeId);
      child = spawned.child as ChildProcessWithoutNullStreams;
      sendJson(ws, {
        jsonrpc: '2.0',
        method: '$/devsetu/ready',
        params: {
          server: 'zuban',
          license: 'AGPL-3.0',
          notice: 'Language intelligence uses Zuban (AGPL-3.0). Source: https://github.com/zubanls/zuban',
          rootUri: 'file:///workspace',
        },
      });

      child.stdout.on('data', (chunk: Buffer) => {
        const msgs = parser.push(chunk);
        for (const msg of msgs) sendJson(ws, msg);
        codeLabLsp.markActivity(userId, challengeId);
      });
      child.stderr.on('data', (chunk: Buffer) => {
        const text = chunk.toString('utf8');
        if (text.trim()) {
          console.log(`[code-lab-lsp] stderr user=${userId} challenge=${challengeId}: ${text.slice(0, 400)}`);
        }
      });
      child.on('exit', (code, signal) => {
        console.log(`[code-lab-lsp] zuban exit code=${code} signal=${signal}`);
        sendJson(ws, {
          jsonrpc: '2.0',
          method: '$/devsetu/exit',
          params: { code, signal },
        });
        closeAll();
      });
      child.on('error', (err: Error) => {
        sendJson(ws, {
          jsonrpc: '2.0',
          method: '$/devsetu/error',
          params: { message: err.message },
        });
        closeAll();
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      sendJson(ws, { jsonrpc: '2.0', method: '$/devsetu/error', params: { message } });
      closeAll();
    }
  })();

  ws.on('message', (raw: unknown) => {
    if (!child || !child.stdin.writable) return;
    try {
      const text = Buffer.isBuffer(raw) ? raw.toString('utf8') : String(raw);
      const msg = JSON.parse(text) as object;
      child.stdin.write(encodeLsp(msg));
      codeLabLsp.markActivity(userId, challengeId);
    } catch (err: unknown) {
      console.warn('[code-lab-lsp] bad client frame', err instanceof Error ? err.message : err);
    }
  });

  ws.on('close', closeAll);
  ws.on('error', closeAll);
}

module.exports = { handleConnection };
