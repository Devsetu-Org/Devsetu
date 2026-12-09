import React from 'react';
import type { ReadingFigureAnimation } from '../constants/k8sReadings';

/** Docker blog figures — same dark primer / brand-green language as Git and Linux. */

function shell(id: string, animate: boolean, body: React.ReactNode): JSX.Element {
  return (
    <div
      className={`git-motion docker-motion docker-motion--${id}${animate ? '' : ' git-motion--still'}`}
      aria-hidden
    >
      {body}
    </div>
  );
}

/* —— B0 —— */

const DRIFT_HOSTS = [
  { name: 'Laptop', rows: ['app v1.4', 'python 3.13', 'libs locked', 'config v1'], drift: 1 },
  { name: 'Staging', rows: ['app v1.4', 'python 3.12', 'libs +1 upgrade', 'config v1'], drift: 2 },
  { name: 'Prod', rows: ['app v1.4', 'python 3.12', 'libs locked', 'config edited'], drift: 3 },
] as const;

const IMAGE_ROWS = ['app v1.4', 'python 3.12', 'libs locked', 'config v1'];

function DriftVsImageAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'drift-vs-image',
    animate,
    <>
      <p className="git-motion-thesis">
        The app is the <strong>whole stack</strong>. Build it by hand per machine and it drifts;
        pack it <strong>once</strong> and every machine matches.
      </p>
      <div className="git-motion-compare">
        <div className="git-motion-panel git-motion-panel--before">
          <span className="git-motion-kicker">Assembled on each machine</span>
          <div className="docker-drift-hosts">
            {DRIFT_HOSTS.map((h) => (
              <div className="docker-drift-host" key={h.name}>
                <strong>{h.name}</strong>
                {h.rows.map((r, i) => (
                  <span
                    key={r}
                    className={`docker-drift-row${i === h.drift ? ' is-drift' : ''}`}
                    data-d={i === h.drift ? h.name.toLowerCase() : undefined}
                  >
                    {r}
                  </span>
                ))}
              </div>
            ))}
          </div>
          <p className="git-motion-footnote">Same code, three slightly different apps</p>
        </div>
        <div className="git-motion-pivot">
          <span className="git-motion-pivot-line" />
          <span className="git-motion-pivot-badge">VS</span>
          <span className="git-motion-pivot-line" />
        </div>
        <div className="git-motion-panel git-motion-panel--after">
          <span className="git-motion-kicker">Packed once, shipped everywhere</span>
          <div className="docker-drift-image">
            <em>image · my-api:v1.4</em>
            {IMAGE_ROWS.map((r) => (
              <span key={r}>{r}</span>
            ))}
          </div>
          <div className="docker-drift-drops">
            <i data-i="1" />
            <i data-i="2" />
            <i data-i="3" />
          </div>
          <div className="docker-drift-copies">
            {['Laptop', 'Staging', 'Prod'].map((n, i) => (
              <div className="docker-drift-copy" data-i={i + 1} key={n}>
                <strong>{n}</strong>
                <span className="docker-drift-mini">
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
                <small>my-api:v1.4</small>
              </div>
            ))}
          </div>
          <p className="git-motion-footnote">One artifact, identical bytes on every machine</p>
        </div>
      </div>
    </>,
  );
}

const PROC_VIEWS = [
  { tag: 'mount ns', label: 'Files', value: '/ comes from the image, not the host disk' },
  { tag: 'net ns', label: 'Network', value: 'own eth0 · 172.17.0.2 · port 8000' },
  { tag: 'pid ns', label: 'Processes', value: 'sees only itself, as PID 1' },
  { tag: 'cgroup', label: 'Limits', value: 'max 512 MB memory · 1 CPU' },
];

function ContainerProcessAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'container-process',
    animate,
    <>
      <p className="git-motion-thesis">
        A container is an <strong>ordinary process</strong> on the host. Only its{' '}
        <strong>view</strong> of the machine is fenced.
      </p>
      <div className="docker-proc">
        <div className="docker-proc-host">
          <div className="docker-proc-head">
            <span className="git-motion-kicker">Host · ps</span>
            <em>one Linux kernel</em>
          </div>
          <div className="docker-proc-table">
            <span className="is-h">PID</span>
            <span className="is-h">COMMAND</span>
            <span>1</span>
            <span>systemd</span>
            <span>812</span>
            <span>sshd</span>
            <span>903</span>
            <span>cron</span>
            <span className="docker-proc-me">48213</span>
            <span className="docker-proc-me">my-api</span>
          </div>
          <p className="docker-proc-note">Visible to the host like any other process</p>
        </div>
        <div className="docker-proc-arrow" aria-hidden>
          <i />
          <span>from inside</span>
        </div>
        <div className="docker-proc-view">
          <div className="docker-proc-head">
            <span className="git-motion-kicker">What my-api sees</span>
          </div>
          {PROC_VIEWS.map((v, i) => (
            <div className="docker-proc-row" data-r={i + 1} key={v.label}>
              <b>{v.tag}</b>
              <span>
                <strong>{v.label}</strong>
                <small>{v.value}</small>
              </span>
            </div>
          ))}
        </div>
      </div>
      <p className="git-motion-footnote">
        <strong>Namespaces</strong> give the private views · <strong>cgroups</strong> set the limits
      </p>
    </>,
  );
}

function VmVsContainerAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'vm-vs-container',
    animate,
    <>
      <p className="git-motion-thesis">
        A VM boots a <strong>guest kernel</strong>. A container shares the{' '}
        <strong>host kernel</strong>.
      </p>
      <div className="git-motion-compare">
        <div className="git-motion-panel git-motion-panel--before">
          <span className="git-motion-kicker">Virtual machine</span>
          <div className="docker-motion-stack">
            <div className="docker-motion-layer" data-layer="app">
              app
            </div>
            <div className="docker-motion-layer" data-layer="libs">
              libraries
            </div>
            <div className="docker-motion-layer is-heavy" data-layer="guest">
              guest OS + kernel
            </div>
            <div className="docker-motion-layer is-base" data-layer="hw">
              hardware
            </div>
          </div>
          <div className="docker-boot is-slow">
            <span>boot guest OS → start app</span>
            <i />
            <em>~30 s</em>
          </div>
          <p className="git-motion-footnote">A full OS per VM · few per host</p>
        </div>
        <div className="git-motion-pivot">
          <span className="git-motion-pivot-line" />
          <span className="git-motion-pivot-badge">VS</span>
          <span className="git-motion-pivot-line" />
        </div>
        <div className="git-motion-panel git-motion-panel--after">
          <span className="git-motion-kicker">Containers</span>
          <div className="docker-motion-stack docker-motion-stack--containers">
            <div className="docker-motion-ctrs">
              <div className="docker-motion-ctr" data-i="1">
                <span>app</span>
                <em>libs</em>
              </div>
              <div className="docker-motion-ctr" data-i="2">
                <span>app</span>
                <em>libs</em>
              </div>
              <div className="docker-motion-ctr" data-i="3">
                <span>app</span>
                <em>libs</em>
              </div>
            </div>
            <div className="docker-motion-layer is-shared" data-layer="host">
              host OS + shared kernel
            </div>
            <div className="docker-motion-layer is-base" data-layer="hw">
              hardware
            </div>
          </div>
          <div className="docker-boot is-fast">
            <span>start app process</span>
            <i />
            <em>~0.3 s</em>
          </div>
          <p className="git-motion-footnote">Only the app and its files · many per host</p>
        </div>
      </div>
    </>,
  );
}

const RUN_STOPS = [
  { role: 'client', kicker: 'Client', name: 'docker CLI', status: 'API call over /var/run/docker.sock' },
  { role: 'engine', kicker: 'Engine', name: 'dockerd', status: 'my-api:v4.2.0 not found locally' },
  { role: 'registry', kicker: 'Registry', name: 'registry.example.com', status: 'pull 2 layers · 3 already cached' },
  { role: 'host', kicker: 'Host kernel', name: 'container web', status: 'writable layer · namespaces · limits' },
];

function RunUnderTheHoodAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'run-under-the-hood',
    animate,
    <>
      <p className="git-motion-thesis">
        <code>docker run</code> is a request. The <strong>engine</strong> pulls, creates and starts;
        the client just asks.
      </p>
      <div className="docker-run">
        <div className="docker-run-cmd">
          <span>$</span>
          <code>docker run -d --name web my-api:v4.2.0</code>
        </div>
        <div className="docker-run-track">
          <i className="docker-run-packet" />
        </div>
        <ol className="docker-run-stops">
          {RUN_STOPS.map((s, i) => (
            <li className="docker-run-stop" data-role={s.role} data-s={i + 1} key={s.role}>
              <b>{i + 1}</b>
              <span className="git-motion-kicker">{s.kicker}</span>
              <strong>{s.name}</strong>
              <small>{s.status}</small>
            </li>
          ))}
        </ol>
        <div className="docker-run-result">
          <span className="docker-run-pid">PID 1 · my-api running</span>
          <code>9f3c2a71e0b4…</code>
        </div>
      </div>
      <p className="git-motion-footnote">
        The printed ID is the engine’s answer. The prompt returns; the container keeps running.
      </p>
    </>,
  );
}

/* —— B1 —— */

const LIFE_STATES = [
  { id: 'created', label: 'created', detail: 'named, not running', chip: null },
  { id: 'running', label: 'running', detail: 'main process up', chip: null },
  { id: 'exited', label: 'exited', detail: 'process gone · notes stay', chip: 'logs ✓' },
  { id: 'removed', label: 'removed', detail: 'name + logs gone', chip: 'logs ✕' },
] as const;

function LifecycleAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'lifecycle',
    animate,
    <>
      <p className="git-motion-thesis">
        A container lives as long as its <strong>main process</strong>. Logs survive stop —
        not remove.
      </p>
      <div className="docker-life">
        {LIFE_STATES.map((s, i) => (
          <React.Fragment key={s.id}>
            {i > 0 && (
              <span
                className={`docker-life-arrow${s.id === 'removed' ? ' is-warn' : ''}`}
                data-a={i}
              >
                {s.id === 'running' ? 'start' : s.id === 'exited' ? 'exit / stop' : 'rm'}
        </span>
            )}
            <div
              className={`docker-life-state${s.id === 'removed' ? ' is-gone' : ''}`}
              data-state={s.id}
              data-s={i + 1}
            >
              <strong>{s.label}</strong>
              <em>{s.detail}</em>
              {s.chip && (
                <span className={`docker-life-chip${s.id === 'removed' ? ' is-gone' : ''}`}>
                  {s.chip}
        </span>
              )}
        </div>
          </React.Fragment>
        ))}
      </div>
      <p className="git-motion-footnote">
        Read <code>docker logs</code> while the container is exited — before you{' '}
        <code>docker rm</code>.
      </p>
    </>,
  );
}

function RunVsExecAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'run-vs-exec',
    animate,
    <>
      <p className="git-motion-thesis">
        <strong>run</strong> starts a new container.{' '}
        <strong>exec</strong> adds a process inside one that already exists.
      </p>
      <div className="git-motion-compare">
        <div className="git-motion-panel git-motion-panel--before">
          <span className="git-motion-kicker">docker run</span>
          <div className="docker-rx-image">
            <em>image</em>
            <strong>my-api:v1.4</strong>
            <small>read-only layers</small>
          </div>
          <div className="docker-rx-arrow" data-side="run">
            <i />
            <span>creates</span>
          </div>
          <div className="docker-rx-box is-new" data-side="run">
            <strong>new container</strong>
            <span className="docker-rx-pid">PID 1 · my-api</span>
            <em>own writable layer</em>
          </div>
          <p className="git-motion-footnote">Fresh instance from the image</p>
        </div>
        <div className="git-motion-pivot">
          <span className="git-motion-pivot-line" />
          <span className="git-motion-pivot-badge">VS</span>
          <span className="git-motion-pivot-line" />
        </div>
        <div className="git-motion-panel git-motion-panel--after">
          <span className="git-motion-kicker">docker exec</span>
          <div className="docker-rx-box is-live" data-side="exec">
            <strong>existing container</strong>
            <span className="docker-rx-pid">PID 1 · my-api</span>
            <span className="docker-rx-shell" data-side="exec">
              + shell
            </span>
            <em>same writable layer</em>
          </div>
          <p className="git-motion-footnote">Extra process inside — not a second container</p>
        </div>
      </div>
    </>,
  );
}

/* —— B2 —— */

const LAYER_LINES = [
  { instr: 'FROM python:3.12-slim', kind: 'base' },
  { instr: 'COPY requirements.txt .', kind: 'copy' },
  { instr: 'RUN pip install …', kind: 'run' },
  { instr: 'COPY app.py .', kind: 'copy' },
] as const;

function LayerStackAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'layer-stack',
    animate,
    <>
      <p className="git-motion-thesis">
        Build freezes <strong>read-only layers</strong>. A container adds one{' '}
        <strong>writable</strong> layer on top.
      </p>
      <div className="docker-layers">
        <div className="docker-layers-file">
          <span className="git-motion-kicker">Dockerfile</span>
          {LAYER_LINES.map((l, i) => (
            <code key={l.instr} data-l={i + 1}>
              {l.instr}
            </code>
          ))}
        </div>
        <div className="docker-layers-arrow" aria-hidden>
          <i />
          <span>build</span>
        </div>
        <div className="docker-layers-stack">
          <span className="git-motion-kicker">Image</span>
          {[...LAYER_LINES].reverse().map((l, i) => (
            <div
              className={`docker-layers-row is-${l.kind}`}
              data-l={LAYER_LINES.length - i}
              key={l.instr}
            >
              {l.instr.replace(' …', '')}
            </div>
          ))}
          <div className="docker-layers-row is-write" data-l="5">
            writable · container only
          </div>
        </div>
      </div>
      <p className="git-motion-footnote">
        Delete the container and the writable layer goes with it. The image stays.
      </p>
    </>,
  );
}

const CACHE_STEPS = ['FROM', 'COPY reqs', 'RUN pip', 'COPY app'] as const;

function CacheBustAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'cache-bust',
    animate,
    <>
      <p className="git-motion-thesis">
        Edit <code>app.py</code>. Code-first rebuilds <strong>everything</strong>. Deps-first
        rebuilds <strong>only the last layer</strong>.
      </p>
      <div className="git-motion-compare">
        <div className="git-motion-panel git-motion-panel--before">
          <span className="git-motion-kicker">Code first · cache bust</span>
          <div className="docker-cache-steps">
            {CACHE_STEPS.map((s, i) => (
              <div className="docker-cache-step is-bust" data-i={i + 1} key={`bad-${s}`}>
                <strong>{s}</strong>
                <em>rebuilds</em>
              </div>
            ))}
          </div>
          <p className="git-motion-footnote">COPY app before pip → every edit reinstalls</p>
        </div>
        <div className="git-motion-pivot">
          <span className="git-motion-pivot-line" />
          <span className="git-motion-pivot-badge">VS</span>
          <span className="git-motion-pivot-line" />
        </div>
        <div className="git-motion-panel git-motion-panel--after">
          <span className="git-motion-kicker">Deps first · cache hit</span>
          <div className="docker-cache-steps">
            {CACHE_STEPS.map((s, i) => (
              <div
                className={`docker-cache-step${i < 3 ? ' is-hit' : ' is-run'}`}
                data-i={i + 1}
                key={`good-${s}`}
              >
                <strong>{s}</strong>
                <em>{i < 3 ? 'cached' : 'rebuilds'}</em>
              </div>
            ))}
          </div>
          <p className="git-motion-footnote">COPY app last → only the last layer runs again</p>
        </div>
      </div>
    </>,
  );
}

function MultistageAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'multistage',
    animate,
    <>
      <p className="git-motion-thesis">
        Build in a <strong>fat</strong> stage. Ship only the <strong>artifact</strong>.
      </p>
      <div className="docker-ms">
        <div className="docker-ms-stage is-fat">
          <span className="git-motion-kicker">Stage 1 · build</span>
          <strong>golang:1.22</strong>
          <ul>
            <li>compiler</li>
            <li>module cache</li>
            <li>source + tests</li>
            <li className="is-keep">my-api binary</li>
          </ul>
        </div>
        <div className="docker-ms-arrow" aria-hidden>
          <i />
          <span>COPY --from</span>
        </div>
        <div className="docker-ms-stage is-slim">
          <span className="git-motion-kicker">Stage 2 · run</span>
          <strong>distroless/static</strong>
          <ul>
            <li className="is-keep">my-api binary</li>
          </ul>
          <em>no compiler · no source</em>
        </div>
      </div>
      <p className="git-motion-footnote">The runtime image never held the build tools.</p>
    </>,
  );
}

/* —— B3 —— */

function Pid1SignalsAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'pid1-signals',
    animate,
    <>
      <p className="git-motion-thesis">
        <code>docker stop</code> signals <strong>PID 1</strong>. Who that is depends on how you wrote{' '}
        <code>CMD</code>.
      </p>
      <div className="git-motion-compare">
        <div className="git-motion-panel git-motion-panel--before">
          <span className="git-motion-kicker">Shell form</span>
          <div className="docker-pid-tree">
            <div className="docker-pid-node is-bad" data-p="1">
              <strong>PID 1 · sh</strong>
              <em>ignores SIGTERM</em>
            </div>
            <div className="docker-pid-edge" />
            <div className="docker-pid-node" data-p="2">
              <strong>python app.py</strong>
              <em>never hears stop</em>
            </div>
          </div>
          <div className="docker-pid-timer is-bad" data-side="bad">
            <span>SIGTERM</span>
            <i />
            <em>10s → SIGKILL</em>
          </div>
          <p className="git-motion-footnote">Mid-request kill · exit 137</p>
        </div>
        <div className="git-motion-pivot">
          <span className="git-motion-pivot-line" />
          <span className="git-motion-pivot-badge">VS</span>
          <span className="git-motion-pivot-line" />
        </div>
        <div className="git-motion-panel git-motion-panel--after">
          <span className="git-motion-kicker">Exec form</span>
          <div className="docker-pid-tree">
            <div className="docker-pid-node is-good" data-p="1">
              <strong>PID 1 · python</strong>
              <em>hears SIGTERM</em>
            </div>
          </div>
          <div className="docker-pid-timer is-good" data-side="good">
            <span>SIGTERM</span>
            <i />
            <em>drain → exit 0</em>
          </div>
          <p className="git-motion-footnote">Clean shutdown · in-flight work finishes</p>
        </div>
      </div>
    </>,
  );
}

const HEALTH_TICKS = [
  { state: 'starting', label: 'starting', note: 'warm-up · failures ignored' },
  { state: 'healthy', label: 'healthy', note: 'probe exit 0' },
  { state: 'unhealthy', label: 'unhealthy', note: 'retries exhausted' },
] as const;

function HealthStatesAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'health-states',
    animate,
    <>
      <p className="git-motion-thesis">
        Process <strong>Up</strong> is not the same as app <strong>healthy</strong>.
      </p>
      <div className="git-motion-compare">
        <div className="git-motion-panel git-motion-panel--before">
          <span className="git-motion-kicker">No HEALTHCHECK</span>
          <div className="docker-health-plain">
            <strong>Up 3 minutes</strong>
            <em>process alive</em>
            <span className="docker-health-hung" data-side="plain">
              app hung · nobody asked
            </span>
          </div>
          <p className="git-motion-footnote">docker ps only sees the process</p>
        </div>
        <div className="git-motion-pivot">
          <span className="git-motion-pivot-line" />
          <span className="git-motion-pivot-badge">VS</span>
          <span className="git-motion-pivot-line" />
        </div>
        <div className="git-motion-panel git-motion-panel--after">
          <span className="git-motion-kicker">With HEALTHCHECK</span>
          <div className="docker-health-track">
            {HEALTH_TICKS.map((t, i) => (
              <div className="docker-health-tick" data-h={t.state} data-i={i + 1} key={t.state}>
                <b>{i + 1}</b>
                <strong>{t.label}</strong>
                <em>{t.note}</em>
              </div>
            ))}
          </div>
          <p className="git-motion-footnote">Probe ticks: starting → healthy → unhealthy</p>
        </div>
      </div>
    </>,
  );
}

/* —— B4 —— */

function ConfigPrecedenceAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'config-precedence',
    animate,
    <>
      <p className="git-motion-thesis">
        Three sources, one key. The <strong>rightmost</strong> value is what the container sees.
      </p>
      <div className="docker-cfg">
        <div className="docker-cfg-src" data-s="1">
          <span className="git-motion-kicker">Image ENV</span>
          <code>LOG_LEVEL=info</code>
        </div>
        <span className="docker-cfg-plus" data-a="1">
          →
        </span>
        <div className="docker-cfg-src" data-s="2">
          <span className="git-motion-kicker">env-file</span>
          <code>LOG_LEVEL=warn</code>
        </div>
        <span className="docker-cfg-plus" data-a="2">
          →
        </span>
        <div className="docker-cfg-src is-win" data-s="3">
          <span className="git-motion-kicker">-e</span>
          <code>LOG_LEVEL=debug</code>
        </div>
        <span className="docker-cfg-plus" data-a="3">
          →
        </span>
        <div className="docker-cfg-result" data-s="4">
          <span className="git-motion-kicker">Container sees</span>
          <strong>debug</strong>
        </div>
      </div>
      <p className="git-motion-footnote">Defaults in the image · batches in a file · one-offs with `-e`</p>
    </>,
  );
}

function SecretInLayersAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'secret-in-layers',
    animate,
    <>
      <p className="git-motion-thesis">
        A later <code>rm</code> cannot erase an earlier layer. A{' '}
        <strong>secret mount</strong> never becomes a layer.
      </p>
      <div className="git-motion-compare">
        <div className="git-motion-panel git-motion-panel--before">
          <span className="git-motion-kicker">COPY then rm</span>
          <div className="docker-sec-stack">
            <div className="docker-sec-layer is-leak" data-l="1">
              COPY secret.txt
            </div>
            <div className="docker-sec-layer" data-l="2">
              RUN use secret
            </div>
            <div className="docker-sec-layer is-fake" data-l="3">
              RUN rm secret.txt
            </div>
          </div>
          <p className="git-motion-footnote">Still readable in layer 1</p>
        </div>
        <div className="git-motion-pivot">
          <span className="git-motion-pivot-line" />
          <span className="git-motion-pivot-badge">VS</span>
          <span className="git-motion-pivot-line" />
        </div>
        <div className="git-motion-panel git-motion-panel--after">
          <span className="git-motion-kicker">Secret mount</span>
          <div className="docker-sec-mount" data-side="good">
            <em>RUN --mount=type=secret</em>
            <strong>visible only during this RUN</strong>
            <small>never written to a layer</small>
          </div>
          <p className="git-motion-footnote">History stays clean</p>
        </div>
      </div>
    </>,
  );
}

/* —— B5 —— */

function WritableLayerLossAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'writable-layer-loss',
    animate,
    <>
      <p className="git-motion-thesis">
        Data in the <strong>writable layer</strong> dies with <code>rm</code>. A{' '}
        <strong>named volume</strong> comes back.
      </p>
      <div className="git-motion-compare">
        <div className="git-motion-panel git-motion-panel--before">
          <span className="git-motion-kicker">Writable layer only</span>
          <div className="docker-data-box" data-side="lose">
            <strong>db container</strong>
            <em>notes.db in writable layer</em>
            <span className="docker-data-gone" data-side="lose">
              docker rm → data gone
            </span>
          </div>
          <p className="git-motion-footnote">Redeploy starts empty</p>
        </div>
        <div className="git-motion-pivot">
          <span className="git-motion-pivot-line" />
          <span className="git-motion-pivot-badge">VS</span>
          <span className="git-motion-pivot-line" />
        </div>
        <div className="git-motion-panel git-motion-panel--after">
          <span className="git-motion-kicker">Named volume</span>
          <div className="docker-data-vol" data-side="keep">
            <em>volume notes-data</em>
          </div>
          <div className="docker-data-box is-ok" data-side="keep">
            <strong>new db container</strong>
            <em>same volume remounted</em>
            <span className="docker-data-kept">data intact</span>
          </div>
          <p className="git-motion-footnote">Replace the container, keep the volume name</p>
        </div>
      </div>
    </>,
  );
}

function MountTypesAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'mount-types',
    animate,
    <>
      <p className="git-motion-thesis">
        Three places for files: <strong>volume</strong>, <strong>bind</strong>,{' '}
        <strong>tmpfs</strong>.
      </p>
      <div className="docker-mounts">
        <div className="docker-mount" data-m="1">
          <span className="git-motion-kicker">Named volume</span>
          <strong>Docker-managed</strong>
          <em>survives rm</em>
          <small>databases · persistent data</small>
        </div>
        <div className="docker-mount" data-m="2">
          <span className="git-motion-kicker">Bind mount</span>
          <strong>Host path</strong>
          <em>live both ways</em>
          <small>dev sync · templates</small>
        </div>
        <div className="docker-mount" data-m="3">
          <span className="git-motion-kicker">tmpfs</span>
          <strong>RAM only</strong>
          <em>gone on stop</em>
          <small>scratch · hot cache</small>
        </div>
      </div>
      <p className="git-motion-footnote">Pick by how long the data must live and who owns the path</p>
    </>,
  );
}

/* —— B6 —— */

function DefaultVsUserBridgeAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'default-vs-user-bridge',
    animate,
    <>
      <p className="git-motion-thesis">
        Default bridge: <strong>IPs only</strong>. User-defined: <strong>names resolve</strong>.
      </p>
      <div className="git-motion-compare">
        <div className="git-motion-panel git-motion-panel--before">
          <span className="git-motion-kicker">Default bridge</span>
          <div className="docker-net-row">
            <span>my-api</span>
            <span>notes-db</span>
          </div>
          <code className="docker-net-fail" data-side="bad">
            getent hosts notes-db → fail
          </code>
          <p className="git-motion-footnote">Reach by IP only — addresses churn</p>
        </div>
        <div className="git-motion-pivot">
          <span className="git-motion-pivot-line" />
          <span className="git-motion-pivot-badge">VS</span>
          <span className="git-motion-pivot-line" />
        </div>
        <div className="git-motion-panel git-motion-panel--after">
          <span className="git-motion-kicker">User-defined network</span>
          <div className="docker-net-row is-ok">
            <span>my-api</span>
            <span>notes-db</span>
          </div>
          <code className="docker-net-ok" data-side="good">
            notes-db → 172.18.0.2
          </code>
          <p className="git-motion-footnote">Embedded DNS resolves container names</p>
        </div>
      </div>
    </>,
  );
}

function PortPublishAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'port-publish',
    animate,
    <>
      <p className="git-motion-thesis">
        <strong>Publish</strong> opens a host door. Unpublished stays on the network only.
      </p>
      <div className="docker-ports">
        <div className="docker-port is-open" data-p="1">
          <strong>0.0.0.0:8080</strong>
          <em>reachable from outside</em>
          <small>→ container :8000</small>
        </div>
        <div className="docker-port is-local" data-p="2">
          <strong>127.0.0.1:8080</strong>
          <em>host only</em>
          <small>→ container :8000</small>
        </div>
        <div className="docker-port is-block" data-p="3">
          <strong>notes-db</strong>
          <em>no -p</em>
          <small>internal network only</small>
        </div>
      </div>
      <p className="git-motion-footnote">EXPOSE documents · -p publishes · omit -p for private peers</p>
    </>,
  );
}

/* —— B7 —— */

function ComposeUpAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'compose-up',
    animate,
    <>
      <p className="git-motion-thesis">
        Many <code>docker run</code> lines collapse into <strong>one file</strong>.
      </p>
      <div className="docker-cmp">
        <div className="docker-cmp-runs" data-side="runs">
          <code>docker run … web</code>
          <code>docker run … notes-db</code>
          <code>docker network create …</code>
          <code>docker volume create …</code>
        </div>
        <div className="docker-cmp-arrow" aria-hidden>
          <i />
          <span>compose up</span>
        </div>
        <div className="docker-cmp-file" data-side="file">
          <span className="git-motion-kicker">compose.yaml</span>
          <strong>web + notes-db</strong>
          <em>network · volume · services</em>
        </div>
      </div>
      <p className="git-motion-footnote">One up creates the unit; one down tears it down</p>
    </>,
  );
}

function DependsHealthyAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'depends-healthy',
    animate,
    <>
      <p className="git-motion-thesis">
        Plain <code>depends_on</code> waits for <strong>start</strong>.{' '}
        <code>service_healthy</code> waits for the <strong>probe</strong>.
      </p>
      <div className="git-motion-compare">
        <div className="git-motion-panel git-motion-panel--before">
          <span className="git-motion-kicker">depends_on only</span>
          <div className="docker-dep">
            <span className="is-db" data-side="bad">
              notes-db starting…
            </span>
            <span className="is-api is-err" data-side="bad">
              web up → connection errors
            </span>
          </div>
          <p className="git-motion-footnote">Container started ≠ app ready</p>
        </div>
        <div className="git-motion-pivot">
          <span className="git-motion-pivot-line" />
          <span className="git-motion-pivot-badge">VS</span>
          <span className="git-motion-pivot-line" />
        </div>
        <div className="git-motion-panel git-motion-panel--after">
          <span className="git-motion-kicker">service_healthy</span>
          <div className="docker-dep">
            <span className="is-db is-ok" data-side="good">
              notes-db healthy ✓
            </span>
            <span className="is-api is-ok" data-side="good">
              web starts after probe
            </span>
          </div>
          <p className="git-motion-footnote">Needs a HEALTHCHECK on the dependency</p>
        </div>
      </div>
    </>,
  );
}

function ComposeMergeAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'compose-merge',
    animate,
    <>
      <p className="git-motion-thesis">
        Base file + override <strong>merge</strong> into the effective config.
      </p>
      <div className="docker-merge">
        <div className="docker-merge-card">
          <span className="git-motion-kicker">compose.yaml</span>
          <code>services.web.image</code>
          <code>services.notes-db</code>
        </div>
        <span className="docker-merge-plus">+</span>
        <div className="docker-merge-card is-over">
          <span className="git-motion-kicker">compose.prod.yaml</span>
          <code>restart: unless-stopped</code>
          <code>no bind mounts</code>
        </div>
        <span className="docker-merge-plus">→</span>
        <div className="docker-merge-card is-out">
          <span className="git-motion-kicker">effective</span>
          <strong>merged stack</strong>
        </div>
      </div>
      <p className="git-motion-footnote">Keep one base; layer environment differences</p>
    </>,
  );
}

/* —— B8 —— */

function TagVsDigestAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'tag-vs-digest',
    animate,
    <>
      <p className="git-motion-thesis">
        A <strong>tag</strong> can move. A <strong>digest</strong> names exact bytes.
      </p>
      <div className="docker-tag">
        <div className="docker-tag-col">
          <span className="git-motion-kicker">Tag v1.4</span>
          <div className="docker-tag-ptr" data-side="tag">
            v1.4
          </div>
          <div className="docker-tag-img is-old">build A</div>
          <div className="docker-tag-img is-new" data-side="tag">
            build B
          </div>
        </div>
        <div className="docker-tag-col">
          <span className="git-motion-kicker">Digest</span>
          <div className="docker-tag-ptr is-pin">sha256:9f3c…</div>
          <div className="docker-tag-img is-old is-pinned">build A</div>
        </div>
      </div>
      <p className="git-motion-footnote">Re-push moves v1.4 · digest still points at A</p>
    </>,
  );
}

function RollbackAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'rollback',
    animate,
    <>
      <p className="git-motion-thesis">
        Bad release → run the <strong>known-good</strong> image → replace containers.
      </p>
      <div className="docker-rb">
        <div className="docker-rb-step is-bad" data-r="1">
          <b>1</b>
          <strong>v1.5 live</strong>
          <em>errors spike</em>
        </div>
        <div className="docker-rb-step" data-r="2">
          <b>2</b>
          <strong>pin v1.4 digest</strong>
          <em>known good</em>
        </div>
        <div className="docker-rb-step is-ok" data-r="3">
          <b>3</b>
          <strong>replace web</strong>
          <em>traffic recovers</em>
        </div>
      </div>
      <p className="git-motion-footnote">Rollback is not undo — it is run the previous bits</p>
    </>,
  );
}

/* —— B9 —— */

function RestartPoliciesAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'restart-policies',
    animate,
    <>
      <p className="git-motion-thesis">
        Match the <strong>policy</strong> to the job — batch, API, or come-back-after-reboot.
      </p>
      <div className="docker-rst">
        {[
          { id: 'no', label: 'no', note: 'stays down' },
          { id: 'on-failure', label: 'on-failure', note: 'restart if exit ≠ 0' },
          { id: 'unless-stopped', label: 'unless-stopped', note: 'skips manual stop' },
          { id: 'always', label: 'always', note: 'even after you stopped' },
        ].map((p, i) => (
          <div className="docker-rst-row" data-r={i + 1} key={p.id}>
            <strong>{p.label}</strong>
            <em>{p.note}</em>
          </div>
        ))}
      </div>
      <p className="git-motion-footnote">always on a one-shot job → surprise crashloop after reboot</p>
    </>,
  );
}

function MemoryLimitOomAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'memory-limit-oom',
    animate,
    <>
      <p className="git-motion-thesis">
        No limit: one hog hurts everyone. A limit contains the blast to{' '}
        <strong>exit 137</strong>.
      </p>
      <div className="git-motion-compare">
        <div className="git-motion-panel git-motion-panel--before">
          <span className="git-motion-kicker">No memory limit</span>
          <div className="docker-mem">
            <span className="is-hog" data-side="bad">
              hog
            </span>
            <span className="is-nbr is-hurt">api</span>
            <span className="is-nbr is-hurt">db</span>
          </div>
          <p className="git-motion-footnote">Host pressure · neighbours suffer</p>
        </div>
        <div className="git-motion-pivot">
          <span className="git-motion-pivot-line" />
          <span className="git-motion-pivot-badge">VS</span>
          <span className="git-motion-pivot-line" />
        </div>
        <div className="git-motion-panel git-motion-panel--after">
          <span className="git-motion-kicker">--memory 384m</span>
          <div className="docker-mem">
            <span className="is-hog is-killed" data-side="good">
              hog · OOM 137
            </span>
            <span className="is-nbr is-ok">api</span>
            <span className="is-nbr is-ok">db</span>
          </div>
          <p className="git-motion-footnote">Blast radius = one container</p>
        </div>
      </div>
    </>,
  );
}

function HardeningRingsAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'hardening-rings',
    animate,
    <>
      <p className="git-motion-thesis">
        Harden in rings: <strong>non-root</strong> → caps → read-only → no-new-privileges.
      </p>
      <div className="docker-rings">
        <div className="docker-ring" data-ring="1">
          non-root USER
        </div>
        <div className="docker-ring" data-ring="2">
          --cap-drop ALL
        </div>
        <div className="docker-ring" data-ring="3">
          --read-only + tmpfs
        </div>
        <div className="docker-ring" data-ring="4">
          no-new-privileges
        </div>
      </div>
      <p className="git-motion-footnote">Each ring shrinks what a breakout can do</p>
    </>,
  );
}

/* —— B10 —— */

function DiskFillAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'disk-fill',
    animate,
    <>
      <p className="git-motion-thesis">
        Unbounded logs and cache fill the disk. <strong>Rotation + prune</strong> keep a ceiling.
      </p>
      <div className="git-motion-compare">
        <div className="git-motion-panel git-motion-panel--before">
          <span className="git-motion-kicker">No rotation</span>
          <div className="docker-disk is-full" data-side="bad">
            <i style={{ height: '92%' }} />
            <em>92% full</em>
            <small>logs · dangling images · build cache</small>
          </div>
          <p className="git-motion-footnote">Everything starts failing oddly</p>
        </div>
        <div className="git-motion-pivot">
          <span className="git-motion-pivot-line" />
          <span className="git-motion-pivot-badge">VS</span>
          <span className="git-motion-pivot-line" />
        </div>
        <div className="git-motion-panel git-motion-panel--after">
          <span className="git-motion-kicker">Rotation + prune</span>
          <div className="docker-disk is-ok" data-side="good">
            <i style={{ height: '41%' }} />
            <em>41% used</em>
            <small>max-size · image prune · builder prune</small>
          </div>
          <p className="git-motion-footnote">Watch docker system df</p>
        </div>
      </div>
    </>,
  );
}

function CrashloopTriageAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'crashloop-triage',
    animate,
    <>
      <p className="git-motion-thesis">
        Crashloop triage is a path — not a guess.
      </p>
      <div className="docker-triage">
        {['ps -a', 'exit code', 'logs', 'inspect', 'override entrypoint', 'fix'].map((s, i) => (
          <div className="docker-triage-step" data-t={i + 1} key={s}>
            <b>{i + 1}</b>
            <strong>{s}</strong>
          </div>
        ))}
      </div>
      <p className="git-motion-footnote">Capture evidence before you prune or rebuild blind</p>
    </>,
  );
}

export const DOCKER_ANIM_MAP = {
  'docker-drift-vs-image': DriftVsImageAnim,
  'docker-container-process': ContainerProcessAnim,
  'docker-vm-vs-container': VmVsContainerAnim,
  'docker-run-under-the-hood': RunUnderTheHoodAnim,
  'docker-lifecycle': LifecycleAnim,
  'docker-run-vs-exec': RunVsExecAnim,
  'docker-layer-stack': LayerStackAnim,
  'docker-cache-bust': CacheBustAnim,
  'docker-multistage': MultistageAnim,
  'docker-pid1-signals': Pid1SignalsAnim,
  'docker-health-states': HealthStatesAnim,
  'docker-config-precedence': ConfigPrecedenceAnim,
  'docker-secret-in-layers': SecretInLayersAnim,
  'docker-writable-layer-loss': WritableLayerLossAnim,
  'docker-mount-types': MountTypesAnim,
  'docker-default-vs-user-bridge': DefaultVsUserBridgeAnim,
  'docker-port-publish': PortPublishAnim,
  'docker-compose-up': ComposeUpAnim,
  'docker-depends-healthy': DependsHealthyAnim,
  'docker-compose-merge': ComposeMergeAnim,
  'docker-tag-vs-digest': TagVsDigestAnim,
  'docker-rollback': RollbackAnim,
  'docker-restart-policies': RestartPoliciesAnim,
  'docker-memory-limit-oom': MemoryLimitOomAnim,
  'docker-hardening-rings': HardeningRingsAnim,
  'docker-disk-fill': DiskFillAnim,
  'docker-crashloop-triage': CrashloopTriageAnim,
};

export type DockerReadingFigureAnimation = Extract<
  ReadingFigureAnimation,
  keyof typeof DOCKER_ANIM_MAP
>;
