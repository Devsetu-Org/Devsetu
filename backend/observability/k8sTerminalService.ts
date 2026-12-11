'use strict';

/**
 * Interactive shell for cluster lab sessions (xterm.js via PTY).
 *
 * Kubernetes labs: mints a short-lived kubeconfig for the per-namespace learner
 * ServiceAccount (Role/RoleBinding), then spawns bash with that KUBECONFIG. With
 * K8S_LAB_SHELL_MODE=container, bash runs in an isolated per-terminal container
 * (see workspace/labShell) instead of inside the backend.
 *
 * Box labs (Linux, Docker): a login shell as `learner` inside the lab's box pod
 * (workspace/linuxBox), via kubectl exec with controller credentials; the learner
 * never holds any.
 */

import type { IncomingMessage } from 'http';
import type { IPty, ObservabilityWebSocket } from '../types/ws';
import type { BoxFlavor } from '../types/domain';

const fs = require('fs');
const os = require('os');
const path = require('path');
const pty = require('node-pty');
const sessionStore = require('../db/sessionStore');
const loader = require('../challenges/loader');
const { boxFlavor, isKafkaLabType, isSparkLabType } = require('../challenges/labTypes');
const { isLinuxBlogPlayground } = require('../challenges/linuxPlayground');
const k8sCluster = require('../workspace/k8sCluster');
const labShell = require('../workspace/labShell');
const linuxBox = require('../workspace/linuxBox');
const kafkaBox = require('../workspace/kafkaBox');
const sparkBox = require('../workspace/sparkBox');
const sessionIdle = require('../workspace/sessionIdle');
const sessionExclusivity = require('../workspace/sessionExclusivity');
const terminalEventBus = require('./terminalEventBus');

type OpenTerminal = { clientId: string | null; close: (notice?: string) => void };

/** sessionId → its open terminals and the tab that opened each. */
const openTerminals = new Map<string, Set<OpenTerminal>>();

const MOVED_NOTICE = 'This lab was opened in another tab, so this terminal was disconnected.';

/**
 * Spawn kubectl on a PTY so Ctrl+C is forwarded as bytes to the remote TTY.
 * With ISIG left on, the local PTY turns Ctrl+C into SIGINT and kills kubectl
 * ("Session terminated, killing shell… exit code 130") instead of cancelling
 * the remote command (e.g. an unfinished psql line).
 */
function spawnKubectlPty(
  cmd: { args: string[]; env: NodeJS.ProcessEnv },
  size: { cols: number; rows: number },
): IPty {
  return pty.spawn('/bin/bash', [
    '-c',
    'stty -isig 2>/dev/null || true; exec "$0" "$@"',
    'kubectl',
    ...cmd.args,
  ], {
    name: 'xterm-256color',
    cols: size.cols,
    rows: size.rows,
    env: { ...cmd.env, TERM: 'xterm-256color' },
  });
}

// A finished lab is parked and its namespace handed to the next lab, so a shell
// left open must not keep writing into it.
terminalEventBus.on('session_end', ({ sessionId }: { sessionId?: string }) => {
  const terms = sessionId ? openTerminals.get(sessionId) : undefined;
  if (!terms) return;
  openTerminals.delete(sessionId!);
  introShownSessions.delete(sessionId!);
  for (const t of terms) t.close();
});

// Only the tab holding the lease may drive the lab.
sessionExclusivity.onLeaseMoved((sessionId: string, clientId: string) => {
  const terms = openTerminals.get(sessionId);
  if (!terms) return;
  for (const t of [...terms]) {
    if (t.clientId !== clientId) t.close(MOVED_NOTICE);
  }
});

function parseQuery(req: IncomingMessage): URLSearchParams {
  try {
    return new URL(req.url || '', `http://${(req.headers as Record<string, string>).host}`).searchParams;
  } catch (_e) {
    return new URLSearchParams();
  }
}

/**
 * kubectl's exec client logs these on stderr when the API stream dies (idle
 * teardown, pod delete). They are not shell output and must not reach the learner.
 */
function isKubectlTransportFault(line: string): boolean {
  return /v2\.go:\d+\]/.test(line)
    || line.includes('Copying stdout failed')
    || line.includes('Waiting for server to close stdin failed')
    || line.includes('error reading from error stream');
}

/**
 * True when `partial` is the start of a transport-fault line and not yet complete.
 * Must not match short shell echo — `'error: …'.startsWith('e')` used to swallow
 * typed `e` until the next keystroke (then flush as `ee` / `ex`).
 */
function mightBeTransportFault(partial: string): boolean {
  if (!partial || partial.length > 500) return false;
  if (isKubectlTransportFault(partial)) return true;
  // client-go klog: require the full EMMDD date before holding (never a lone "E").
  // e.g. "E1023 14:56:31.392467   97433 v2.go:151]"
  if (/^E\d{4}( \d{0,2}(:\d{0,2}(:\d{0,2}(\.\d{0,9})?)?)?)?$/.test(partial)) return true;
  if (partial.startsWith('error: error reading')) return true;
  // Only buffer once the prefix is distinctive enough that shell typing cannot collide.
  const faultMsg = 'error: error reading from error stream:';
  return partial.length >= 'error: err'.length && faultMsg.startsWith(partial);
}

function killPty(child: IPty): void {
  const pid = child.pid;
  // Kill the whole group so a kubectl child cannot keep writing after the leader dies.
  if (pid) {
    try {
      process.kill(-pid, 'SIGKILL');
      return;
    } catch (_e) {
      /* not a process-group leader */
    }
  }
  try {
    child.kill('SIGKILL');
  } catch (_e) {
    /* noop */
  }
}

function send(ws: ObservabilityWebSocket, data: string | Buffer | Uint8Array): void {
  if (ws.readyState === ws.OPEN) {
    try {
      ws.send(data);
    } catch (_e) {
      /* socket dead */
    }
  }
}

function sendJson(ws: ObservabilityWebSocket, obj: unknown): void {
  send(ws, JSON.stringify(obj));
}

function sendNotice(ws: ObservabilityWebSocket, message: string): void {
  send(ws, Buffer.from(`\r\n\x1b[33m${message}\x1b[0m\r\n`, 'utf8'));
}

type SessionNames = {
  k8sNamespace?: string | null;
  workspacePrefix?: string | null;
  userId?: string | null;
  candidateName?: string | null;
};

/** Per-learner lab home: /Users/<user-name> (or K8S_LAB_HOME_ROOT / Linux /home). */
function learnerUserName(session: SessionNames): string {
  const ns = String(session.k8sNamespace || session.workspacePrefix || '');
  if (ns.startsWith('ns-') && ns.length > 3) {
    return ns.slice(3);
  }
  const raw = String(session.candidateName || session.userId || 'learner')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return raw || 'learner';
}

function defaultHomeRoot(): string {
  const fromEnv = String(process.env.K8S_LAB_HOME_ROOT || '').trim();
  if (fromEnv) return fromEnv;
  return process.platform === 'darwin' ? '/Users' : '/home';
}

function ensureLearnerHome(userName: string): string {
  const root = defaultHomeRoot();
  const preferred = path.join(root, userName);
  let home: string;
  try {
    fs.mkdirSync(preferred, { recursive: true, mode: 0o700 });
    fs.accessSync(preferred, fs.constants.W_OK);
    home = preferred;
  } catch (err: unknown) {
    const fallback = path.join(os.homedir(), 'devlabs-homes', userName);
    fs.mkdirSync(fallback, { recursive: true, mode: 0o700 });
    console.warn(
      `[k8s-terminal] could not use ${preferred} (${(err as Error).message}); using ${fallback}`,
    );
    home = fallback;
  }

  // Drop leftover lab YAML vim / editorconfig so stock vi/vim is used.
  for (const name of ['.vimrc', '.editorconfig']) {
    const p = path.join(home, name);
    try {
      if (!fs.existsSync(p)) continue;
      const body = fs.readFileSync(p, 'utf8');
      if (
        name === '.vimrc'
          ? /DevLabs lab vim|DevLabsYaml/i.test(body)
          : /\[\*\{yml,yaml\}\]|indent_size = 2/.test(body)
      ) {
        fs.unlinkSync(p);
      }
    } catch (err: unknown) {
      console.warn(`[k8s-terminal] could not remove ${p}: ${(err as Error).message}`);
    }
  }
  return home;
}

function handleConnection(ws: ObservabilityWebSocket, req: IncomingMessage): void {
  const q = parseQuery(req);
  const sessionId = q.get('sessionId');

  if (!sessionId) {
    sendJson(ws, { type: 'error', message: 'sessionId is required' });
    ws.close();
    return;
  }

  const session = sessionStore.get(sessionId);
  if (!session || session.runtime !== 'kubernetes') {
    sendJson(ws, { type: 'error', message: 'kubernetes session not found' });
    ws.close();
    return;
  }
  if (session.status !== 'active') {
    sendJson(ws, { type: 'error', message: 'session is not active' });
    ws.close();
    return;
  }

  const clientId = (q.get('clientId') || '').trim().slice(0, 128) || null;
  if (!sessionExclusivity.isLeaseHolder(sessionId, clientId)) {
    sendNotice(ws, MOVED_NOTICE);
    ws.close();
    return;
  }

  const ns = String(session.k8sNamespace || session.workspacePrefix || '');
  if (!ns) {
    sendJson(ws, { type: 'error', message: 'session missing namespace' });
    ws.close();
    return;
  }

  const challengeId = String(session.challengeId || '');
  const cols = parseInt(q.get('cols') || '120', 10) || 120;
  const rows = parseInt(q.get('rows') || '32', 10) || 32;
  const target: ShellTarget = {
    sessionId,
    ns,
    challengeId,
    cols,
    rows,
    node: (q.get('node') || '').trim() || null,
    exitNotice: isLinuxBlogPlayground(challengeId)
      ? 'The playground stays. Here is a fresh shell.'
      : undefined,
  };
  const sandboxType = loader.getChallenge(challengeId)?.sandboxType;
  const flavor: BoxFlavor | null = boxFlavor(sandboxType);
  const kafka = isKafkaLabType(sandboxType);
  const spark = isSparkLabType(sandboxType);

  void (async () => {
    const started = flavor
      ? await startBoxShell(ws, target, flavor)
      : kafka
        ? await startKafkaShell(ws, target)
        : spark
          ? await startSparkShell(ws, target)
          : await startKubectlShell(ws, target, session);
    if (!started) return;
    if (isLinuxBlogPlayground(challengeId)) {
      started.banner =
        `\x1b[1;36m⚡ This box is yours\x1b[0m \x1b[1m— a real Linux machine beside the blog.\x1b[0m\r\n`
        + `\x1b[38;5;245mTry the commands from the reading in this terminal.\x1b[0m\r\n`;
    }
    attachShell(ws, sessionId, clientId, started, cols);
  })();
}

type ShellTarget = {
  sessionId: string;
  ns: string;
  challengeId: string;
  cols: number;
  rows: number;
  /** Spark labs: shell | ds-spark-01 | ds-spark-02 | … */
  node?: string | null;
  exitNotice?: string;
};

type StartedShell = {
  child: IPty;
  /** Releases what the shell holds (container, kubeconfig) once the PTY is killed. */
  cleanup: () => void;
  banner: string;
};

function spawnFailed(ws: ObservabilityWebSocket, sessionId: string, err: unknown): null {
  console.error(`[k8s-terminal] session=${sessionId} spawn failed: ${(err as Error).message}`);
  sendJson(ws, { type: 'error', message: 'terminal could not start; please retry in a moment' });
  ws.close();
  return null;
}

// The subtitle under the logo. Same for free and paid (no sudo/root wording): the tiers
// differ under the hood, but the pitch to the learner is identical.
const BOX_SUBTITLES: Record<BoxFlavor, string> = {
  linux:
    `\x1b[1;36m⚡ This box is yours\x1b[0m \x1b[1m— a real Linux machine, powered by a real kernel.\x1b[0m\r\n`
    + `\x1b[38;5;245mExplore it, break it, rebuild it — it comes back fresh every time you open the lab.\x1b[0m\r\n`,
  docker:
    `\x1b[1;36m🐳 This box is yours\x1b[0m \x1b[1m— a real Linux machine with Docker baked in.\x1b[0m\r\n`
    + `\x1b[38;5;245mBuild it, run it, break it, rebuild it — it comes back fresh every time you open the lab.\x1b[0m\r\n`,
};

// ---- Intro banner: DEVSETU wordmark with a left-to-right colour sweep ------------
// Shown once per session (animated), then static on reconnects. Each glyph is a fixed
// set of rows so the wordmark is assembled column-aligned and coloured per column.

const LOGO_FONT: Record<string, string[]> = {
  D: ['█████ ', '██  ██', '██  ██', '█████ '],
  E: ['█████', '██   ', '████ ', '█████'],
  V: ['██  ██', '██  ██', ' ████ ', '  ██  '],
  S: ['█████', '██   ', '   ██', '█████'],
  T: ['██████', '  ██  ', '  ██  ', '  ██  '],
  U: ['██  ██', '██  ██', '██  ██', ' ████ '],
};
const LOGO_WORD = 'DEVSETU';
const LOGO_ROWS = LOGO_FONT.D.length;
const LOGO_LINES = Array.from({ length: LOGO_ROWS }, (_unused, r) =>
  LOGO_WORD.split('').map((ch) => LOGO_FONT[ch][r]).join(' '),
);
const LOGO_WIDTH = LOGO_LINES[0].length;
/** Below this terminal width, skip the logo (would wrap): fall back to a plain line. */
const LOGO_MIN_COLS = LOGO_WIDTH + 2;

const CSI = '\x1b[';
const RESET = '\x1b[0m';
// Settled wordmark colours, left→right (xterm-256): cyan into indigo.
const SWEEP_GRADIENT = [51, 50, 44, 38, 39, 33, 69, 63, 99, 135, 171, 177];
const SWEEP_DIM = '\x1b[38;5;238m';
const SWEEP_GLOW = '\x1b[1;38;5;231m';
const SWEEP_BAND = 6;
const SWEEP_STEP = 3;
const SWEEP_FRAME_MS = 24;

function sweepColor(col: number, sweep: number): string {
  if (col > sweep) return SWEEP_DIM;
  if (col > sweep - SWEEP_BAND) return SWEEP_GLOW;
  const i = Math.min(SWEEP_GRADIENT.length - 1, Math.floor((col / LOGO_WIDTH) * SWEEP_GRADIENT.length));
  return `\x1b[38;5;${SWEEP_GRADIENT[i]}m`;
}

/** The wordmark at one sweep position (sweep ≥ LOGO_WIDTH+band ⇒ settled gradient). */
function logoFrame(sweep: number): string {
  let out = '';
  for (let r = 0; r < LOGO_ROWS; r++) {
    const line = LOGO_LINES[r];
    let active = '';
    for (let c = 0; c < line.length; c++) {
      const ch = line[c];
      const code = ch === ' ' ? '' : sweepColor(c, sweep);
      if (code !== active) {
        out += code || RESET;
        active = code;
      }
      out += ch;
    }
    out += `${RESET}${CSI}K\r\n`;
  }
  return out;
}

const LOGO_SETTLED = LOGO_WIDTH + SWEEP_BAND;
const delay = (ms: number): Promise<void> => new Promise((res) => setTimeout(res, ms));

/** Full intro, no motion: settled logo (when it fits) + subtitle. */
function staticBanner(subtitle: string, cols: number): string {
  if (cols < LOGO_MIN_COLS) return `\r\n${subtitle}\r\n`;
  return `\r\n${logoFrame(LOGO_SETTLED)}\r\n${subtitle}\r\n`;
}

/** Play the colour sweep in place, then print the subtitle. */
async function animateBanner(ws: ObservabilityWebSocket, subtitle: string): Promise<void> {
  send(ws, Buffer.from(`${CSI}?25l\r\n${logoFrame(-SWEEP_BAND)}`));
  for (let sweep = -SWEEP_BAND + SWEEP_STEP; sweep <= LOGO_SETTLED; sweep += SWEEP_STEP) {
    if (ws.readyState !== ws.OPEN) break;
    await delay(SWEEP_FRAME_MS);
    send(ws, Buffer.from(`${CSI}${LOGO_ROWS}A${logoFrame(sweep)}`));
  }
  send(ws, Buffer.from(`${CSI}?25h\r\n${subtitle}\r\n`));
}

/** Sessions that have already seen the animated intro (static on later opens). */
const introShownSessions = new Set<string>();

const KAFKA_SUBTITLE =
  `\x1b[1;36m⚡ This cluster is yours\x1b[0m \x1b[1m— three Kafka brokers.\x1b[0m\r\n`
  + `\x1b[38;5;245mBOOTSTRAP_SERVERS lists the three brokers. The Kafka scripts are on PATH.\x1b[0m\r\n`;

const SPARK_SUBTITLE =
  `\x1b[1;36m⚡ This cluster is yours\x1b[0m \x1b[1m— a Spark master and its workers.\x1b[0m\r\n`
  + `\x1b[38;5;245mSPARK_MASTER_URL is set. spark-submit and the Spark scripts are on PATH.\x1b[0m\r\n`;

const SPARK_YARN_SUBTITLE =
  `\x1b[1;36m⚡ This cluster is yours\x1b[0m \x1b[1m— a YARN ResourceManager and its NodeManagers.\x1b[0m\r\n`
  + `\x1b[38;5;245mSubmit from shell with spark-submit --master yarn. RM UI is on ds-spark-01:8088.\x1b[0m\r\n`;

/** Kafka labs: bash on the chosen node (shell / kafka-0..2). No kubeconfig. */
async function startKafkaShell(
  ws: ObservabilityWebSocket,
  { sessionId, ns, challengeId, cols, rows, node }: ShellTarget,
): Promise<StartedShell | null> {
  let child: IPty;
  const { pod } = kafkaBox.resolveShellPod(node);
  try {
    const cmd = await k8sCluster.controllerKubectlCommand(kafkaBox.shellExecArgs(ns, node));
    child = spawnKubectlPty(cmd, { cols, rows });
  } catch (err: unknown) {
    return spawnFailed(ws, sessionId, err);
  }
  console.log(`[k8s-terminal] session=${sessionId} ns=${ns} pod=${pod} challenge=${challengeId}`);
  const where = pod === kafkaBox.SHELL ? 'shell' : pod;
  const banner =
    KAFKA_SUBTITLE
    + `\x1b[38;5;245mThis terminal is on \x1b[1m${where}\x1b[0m\x1b[38;5;245m. Switch nodes from the bar above.\x1b[0m\r\n`;
  return { child, cleanup: () => undefined, banner };
}

/** Spark labs: bash on the chosen node (shell / master / worker). No kubeconfig. */
async function startSparkShell(
  ws: ObservabilityWebSocket,
  { sessionId, ns, challengeId, cols, rows, node }: ShellTarget,
): Promise<StartedShell | null> {
  let child: IPty;
  const { pod } = sparkBox.resolveShellPod(node);
  try {
    const cmd = await k8sCluster.controllerKubectlCommand(sparkBox.shellExecArgs(ns, node));
    child = spawnKubectlPty(cmd, { cols, rows });
  } catch (err: unknown) {
    return spawnFailed(ws, sessionId, err);
  }
  console.log(`[k8s-terminal] session=${sessionId} ns=${ns} pod=${pod} challenge=${challengeId}`);
  const where = pod === sparkBox.SHELL ? 'shell' : pod;
  const shape = String(
    (loader.getChallenge(challengeId)?.k8sPlatform as { shape?: string } | null | undefined)?.shape || '',
  );
  const yarn = shape === 'yarn-2';
  const banner =
    (yarn ? SPARK_YARN_SUBTITLE : SPARK_SUBTITLE)
    + `\x1b[38;5;245mThis terminal is on \x1b[1m${where}\x1b[0m\x1b[38;5;245m. Switch nodes from the bar above.\x1b[0m\r\n`;
  return { child, cleanup: () => undefined, banner };
}

/** Box labs: login shell as `learner` inside the lab's box pod. */
async function startBoxShell(
  ws: ObservabilityWebSocket,
  { sessionId, ns, challengeId, cols, rows, exitNotice }: ShellTarget,
  flavor: BoxFlavor,
): Promise<StartedShell | null> {
  const challenge = loader.getChallenge(challengeId) as {
    category?: string | null;
    k8sPlatform?: { box?: { loginCommand?: string | null } } | null;
  } | null;
  const boxLogin = challenge?.k8sPlatform?.box?.loginCommand;
  // Databases Part A: drop straight into ShowSpot Postgres (psql).
  const loginCommand = boxLogin
    || (String(challenge?.category || '').toLowerCase() === 'databases'
      ? 'psql -h /tmp -p 5433 -U learner -d showspot'
      : null);
  const dbExit = loginCommand
    ? 'Still on this machine — Submit when your query file is ready. Reopening psql.'
    : exitNotice;

  let child: IPty;
  try {
    const cmd = await k8sCluster.controllerKubectlCommand(
      linuxBox.shellExecArgs(ns, dbExit, loginCommand),
    );
    child = spawnKubectlPty(cmd, { cols, rows });
  } catch (err: unknown) {
    return spawnFailed(ws, sessionId, err);
  }
  console.log(`[k8s-terminal] session=${sessionId} ns=${ns} pod=${linuxBox.BOX_POD} challenge=${challengeId}`);
  const banner = loginCommand
    ? `\x1b[1;36m⚡ psql\x1b[0m \x1b[1m— connected to ShowSpot Postgres (showspot).\x1b[0m\r\n`
      + `\x1b[38;5;245mTry:\x1b[0m  \x1b[1m\\dt\x1b[0m  ·  \x1b[1m\\d bookings\x1b[0m  ·  \x1b[1mSELECT * FROM bookings LIMIT 5;\x1b[0m\r\n`
      + `\x1b[38;5;245mWrite final SQL in the \x1b[1mSQL\x1b[0m\x1b[38;5;245m tab (beside Terminal) — autosaves under ~/answers/. Then Submit.\x1b[0m\r\n`
    : BOX_SUBTITLES[flavor];
  return {
    child,
    cleanup: () => undefined,
    banner,
  };
}

/** Kubernetes labs: kubectl shell with the namespace's learner ServiceAccount. */
async function startKubectlShell(
  ws: ObservabilityWebSocket,
  { sessionId, ns, challengeId, cols, rows }: ShellTarget,
  session: SessionNames,
): Promise<StartedShell | null> {
  const userName = learnerUserName(session);
  const labHome = ensureLearnerHome(userName);

  let kubeconfigPath: string;
  try {
    kubeconfigPath = await k8sCluster.createLearnerKubeconfig(ns);
  } catch (err: unknown) {
    sendJson(ws, {
      type: 'error',
      message: `learner kubeconfig setup failed: ${(err as Error).message}`,
    });
    ws.close();
    return null;
  }

  const shellEnv: Record<string, string> = {
    USER: userName,
    LOGNAME: userName,
    TERM: 'xterm-256color',
    LEARNER_NS: ns,
    CHALLENGE_ID: challengeId,
    EDITOR: 'vi',
    VISUAL: 'vi',
    KUBE_EDITOR: 'vi',
    PS1: `\\[\\e[1;32m\\]${userName}\\[\\e[0m\\]:\\w $ `,
  };

  let containerName: string | null = null;
  let displayHome = labHome;
  let child: IPty;
  const spawnHostBash = (): IPty => (
    // Non-login / non-rc shell so host profiles cannot overwrite KUBECONFIG.
    pty.spawn('/bin/bash', ['--noprofile', '--norc'], {
      name: 'xterm-256color',
      cols,
      rows,
      cwd: labHome,
      env: {
        ...shellEnv,
        PATH: process.env.PATH || '/usr/bin:/bin:/usr/sbin:/sbin',
        HOME: labHome,
        KUBECONFIG: kubeconfigPath,
      },
    })
  );
  try {
    if (labShell.enabled()) {
      try {
        const started = await labShell.startShellContainer({
          sessionId,
          userName,
          ns,
          challengeId,
          labHome,
          kubeconfigPath,
          env: shellEnv,
        });
        containerName = started.name;
        displayHome = started.home;
        if (ws.readyState !== ws.OPEN) {
          labShell.stopShellContainer(started.name);
          return null;
        }
        child = pty.spawn('docker', labShell.execArgs(started.name), {
          name: 'xterm-256color',
          cols,
          rows,
          env: { PATH: process.env.PATH || '/usr/bin:/bin:/usr/sbin:/sbin', TERM: 'xterm-256color' },
        });
      } catch (err: unknown) {
        // Local/dev: image or Docker network missing — still open a usable kubectl shell.
        console.warn(
          `[k8s-terminal] session=${sessionId} lab shell container failed (${(err as Error).message}); falling back to host bash`,
        );
        if (containerName) {
          labShell.stopShellContainer(containerName);
          containerName = null;
        }
        displayHome = labHome;
        child = spawnHostBash();
      }
    } else {
      child = spawnHostBash();
    }
  } catch (err: unknown) {
    if (containerName) labShell.stopShellContainer(containerName);
    k8sCluster.removeLearnerKubeconfig(kubeconfigPath);
    return spawnFailed(ws, sessionId, err);
  }

  console.log(
    `[k8s-terminal] session=${sessionId} ns=${ns} user=${userName} home=${labHome} sa=${k8sCluster.LEARNER_SA} challenge=${challengeId}${containerName ? ` container=${containerName}` : ''}`,
  );
  return {
    child,
    cleanup: () => {
      if (containerName) labShell.stopShellContainer(containerName);
      k8sCluster.removeLearnerKubeconfig(kubeconfigPath);
    },
    banner:
      `\x1b[1mKubernetes lab\x1b[0m\r\n`
      + `Home: \x1b[36m${displayHome}\x1b[0m   Namespace: \x1b[32m${ns}\x1b[0m\r\n`
      + `Files saved in the Editor tab land here — try: ls, then kubectl apply -f <file>\r\n`,
  };
}

/** Wire a started shell to the socket: input, resize, output, and teardown. */
function attachShell(
  ws: ObservabilityWebSocket,
  sessionId: string,
  clientId: string | null,
  { child, cleanup, banner }: StartedShell,
  cols: number,
): void {
  let closed = false;
  let muted = false;
  // Incomplete line that might be a kubectl transport fault, held back from the socket.
  let faultPartial = '';
  const closeAll = (notice?: string) => {
    if (closed) return;
    closed = true;
    // Drop anything the shell writes while it dies (kubectl's connection-reset
    // logs) so the learner sees the locked screen instead of that stream.
    muted = true;
    faultPartial = '';
    openTerminals.get(sessionId)?.delete(entry);
    if (notice) sendNotice(ws, notice);
    killPty(child);
    cleanup();
    if (ws.readyState === ws.OPEN) {
      // 4001 tells the page the lab time ran out, instead of showing a dead shell.
      const idle = sessionStore.get(sessionId)?.endReason === 'idle_timeout';
      ws.close(idle ? 4001 : 1000, idle ? 'idle_timeout' : '');
    }
  };
  // The exec stream died. If this lab's time is already up, end it and close the
  // terminal. Never forward the kubectl log lines.
  const onTransportFault = () => {
    muted = true;
    const session = sessionStore.get(sessionId) as {
      status?: string;
      endReason?: string | null;
      lastActivityAt?: number | null;
      startTime?: number;
    } | null;
    const opened = sessionIdle.openedAt(session || {});
    const idle = session?.endReason === 'idle_timeout'
      || (session?.status === 'active' && opened > 0 && Date.now() - opened >= sessionIdle.IDLE_MS);
    if (idle && session?.status === 'active') {
      void sessionIdle.endSessionById(sessionId, 'idle_timeout');
    }
    if (idle || session?.status !== 'active') closeAll();
  };
  const forwardShell = (data: string) => {
    if (muted || !data) return;
    const combined = faultPartial + data;
    faultPartial = '';
    const endedWithNl = combined.endsWith('\n');
    const parts = combined.split('\n');
    if (endedWithNl) parts.pop();
    const tail = endedWithNl ? '' : (parts.pop() ?? '');
    const kept: string[] = [];
    let fault = false;
    for (const line of parts) {
      if (isKubectlTransportFault(line)) fault = true;
      else kept.push(line);
    }
    if (tail) {
      if (isKubectlTransportFault(tail)) fault = true;
      else if (mightBeTransportFault(tail)) faultPartial = tail;
      else kept.push(tail);
    }
    if (kept.length) {
      const flushedTail = Boolean(tail) && !faultPartial && !isKubectlTransportFault(tail);
      const text = flushedTail
        ? (kept.length > 1 ? `${kept.slice(0, -1).join('\n')}\n${kept[kept.length - 1]}` : kept[0])
        : `${kept.join('\n')}\n`;
      send(ws, Buffer.from(text));
    }
    if (fault) onTransportFault();
  };
  const entry: OpenTerminal = { clientId, close: closeAll };
  if (!openTerminals.has(sessionId)) openTerminals.set(sessionId, new Set());
  openTerminals.get(sessionId)!.add(entry);
  // The lab may have ended, or moved to another tab, while the shell was starting.
  if (sessionStore.get(sessionId)?.status !== 'active') {
    closeAll();
    return;
  }
  if (!sessionExclusivity.isLeaseHolder(sessionId, clientId)) {
    closeAll(MOVED_NOTICE);
    return;
  }

  // Lab time starts when the shell is up, not when setup finished.
  sessionIdle.markLabClockStarted(sessionId);

  ws.on('message', (msg: unknown) => {
    const buf = Buffer.isBuffer(msg) ? msg : Buffer.from(msg as ArrayBuffer);
    if (buf.length > 0 && buf[0] === 0x7b /* { */) {
      const asText = buf.toString('utf8');
      if (/^\{\s*"type"\s*:\s*"resize"/.test(asText)) {
        try {
          const parsed = JSON.parse(asText) as { type?: string; cols?: number; rows?: number };
          if (parsed.type === 'resize' && parsed.cols && parsed.rows) {
            try {
              child.resize(parsed.cols, parsed.rows);
            } catch (_e) {
              /* noop */
            }
            return;
          }
        } catch (_e) {
          /* fall through */
        }
      }
    }
    try {
      child.write(buf);
    } catch (_e) {
      /* noop */
    }
  });

  // Hold the shell's output until the intro banner is on screen, so the prompt can't
  // interleave with (or race ahead of) the banner / sweep animation.
  let introDone = false;
  const pending: Buffer[] = [];
  child.onData((data: string) => {
    if (muted) return;
    if (!introDone) {
      pending.push(Buffer.from(data, 'utf8'));
      return;
    }
    forwardShell(data);
  });

  child.onExit(({ exitCode, signal }: { exitCode: number; signal: number }) => {
    console.log(`[k8s-terminal] session=${sessionId} exited code=${exitCode} signal=${signal}`);
    closeAll();
  });

  ws.on('close', () => closeAll());
  ws.on('error', () => closeAll());

  // Animate on the first open per session (if the terminal is wide enough), static after.
  const animate = cols >= LOGO_MIN_COLS && !introShownSessions.has(sessionId);
  if (animate) introShownSessions.add(sessionId);
  void (async () => {
    if (animate) await animateBanner(ws, banner);
    else send(ws, Buffer.from(staticBanner(banner, cols)));
    introDone = true;
    if (muted) return;
    if (pending.length) forwardShell(Buffer.concat(pending).toString('utf8'));
    pending.length = 0;
  })();
}

module.exports = { handleConnection };
