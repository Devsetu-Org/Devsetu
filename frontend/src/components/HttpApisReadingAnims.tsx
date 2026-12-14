import React from 'react';
import type { ReadingFigureAnimation } from '../constants/k8sReadings';

/** HTTP & APIs blog figures — same dark primer / brand-green language as Git. */

function shell(id: string, animate: boolean, body: React.ReactNode): JSX.Element {
  return (
    <div
      className={`git-motion http-motion http-motion--${id}${animate ? '' : ' git-motion--still'}`}
      aria-hidden
    >
      {body}
    </div>
  );
}

function StyleLayersAnim({ animate }: { animate: boolean }): JSX.Element {
  const styles = ['SOAP', 'REST', 'GraphQL', 'gRPC'];
  return shell(
    'style-layers',
    animate,
    <>
      <p className="git-motion-thesis">
        HTTP is <strong>fixed by the standard</strong>. The API style on top is{' '}
        <strong>chosen by your team</strong>.
      </p>
      <div className="http-layers">
        <div className="http-layer is-app">
          <strong>Your app</strong>
          <small>trips · stops · profiles</small>
        </div>
        <div className="http-layer is-style">
          <strong>API style</strong>
          <span className="http-layer-swap">
            {styles.map((name, i) => (
              <em key={name} data-i={i + 1}>
                {name}
              </em>
            ))}
          </span>
          <small className="http-layer-note is-choice">your choice</small>
        </div>
        <div className="http-layer is-http">
          <strong>HTTP</strong>
          <span className="http-layer-parts">
            <code>method</code>
            <code>path</code>
            <code>headers</code>
            <code>status</code>
            <code>body</code>
          </span>
          <small className="http-layer-note">fixed by the standard</small>
        </div>
        <div className="http-layer is-net">
          <strong>Network</strong>
          <small>TCP / QUIC — moves the bytes</small>
        </div>
      </div>
      <p className="git-motion-footnote">Swap the style; the HTTP layer underneath does not change</p>
    </>,
  );
}

function SameJobStylesAnim({ animate }: { animate: boolean }): JSX.Element {
  const cards = [
    {
      name: 'SOAP',
      req: ['POST /TripService', '<Envelope><GetTrip>', '  <id>42</id> …'],
      res: '200 OK · XML (errors inside too)',
      note: 'always POST, always XML',
    },
    {
      name: 'REST',
      req: ['GET /trips/42', 'GET /trips/42/stops'],
      res: '200 OK · JSON, one per URL',
      note: 'URLs + methods + status do the work',
    },
    {
      name: 'GraphQL',
      req: ['POST /graphql', '{ trip(id: 42) {', '    city stops { name } } }'],
      res: '200 OK · exactly those fields',
      note: 'one call, client picks the shape',
    },
    {
      name: 'gRPC',
      req: ['TripService', '  .GetTrip({ id: 42 })', 'HTTP/2 · binary'],
      res: 'Trip { id, city, stops }',
      note: 'a typed function call',
    },
  ];
  return shell(
    'same-job',
    animate,
    <>
      <p className="git-motion-thesis">
        Same job — <strong>fetch trip 42 and its stops</strong> — four shapes on the wire.
      </p>
      <div className="http-job-grid">
        {cards.map((c, i) => (
          <div className="http-job-card" key={c.name} data-i={i + 1}>
            <span className="http-job-name">{c.name}</span>
            <div className="http-job-req">
              {c.req.map((line) => (
                <code key={line}>{line}</code>
              ))}
            </div>
            <div className="http-job-res">
              <span>←</span>
              <code>{c.res}</code>
            </div>
            <small>{c.note}</small>
          </div>
        ))}
      </div>
      <p className="git-motion-footnote">Same data · different requests, call counts, and contracts</p>
    </>,
  );
}

function EraTimelineAnim({ animate }: { animate: boolean }): JSX.Element {
  const eras = [
    { when: 'Late 1990s', pain: 'Servers need to call each other', answer: 'RPC · SOAP' },
    { when: '2000s', pain: 'SOAP is heavy and ignores HTTP', answer: 'REST + JSON' },
    { when: '2011', pain: 'Server cannot speak first', answer: 'WebSockets' },
    { when: '2015', pain: 'Phones make too many calls', answer: 'GraphQL' },
    { when: '2015', pain: 'Hundreds of services need speed', answer: 'gRPC' },
    { when: 'Today', pain: 'No single style fits every job', answer: 'Mix of styles' },
  ];
  return shell(
    'era-timeline',
    animate,
    <>
      <p className="git-motion-thesis">
        Every style is <strong>an answer to a pain</strong> the previous one could not fix.
      </p>
      <div className="http-timeline">
        <span className="http-timeline-track">
          <span className="http-timeline-fill" />
        </span>
        <ol className="http-timeline-nodes">
          {eras.map((e, i) => (
            <li key={e.answer} data-i={i + 1}>
              <span className="http-timeline-when">{e.when}</span>
              <span className="http-timeline-dot" />
              <span className="http-timeline-pain">{e.pain}</span>
              <strong className="http-timeline-answer">{e.answer}</strong>
            </li>
          ))}
        </ol>
      </div>
      <p className="git-motion-footnote">The pipe underneath stayed HTTP almost the whole way</p>
    </>,
  );
}

function MixedSystemAnim({ animate }: { animate: boolean }): JSX.Element {
  const edges = [
    { client: 'Partner apps', style: 'REST', pkt: 'GET /trips/42', dir: 'out' },
    { client: 'Mobile app', style: 'GraphQL', pkt: 'POST /graphql', dir: 'out' },
    { client: 'Browser', style: 'WebSocket', pkt: 'stop added ⚡', dir: 'push' },
  ];
  return shell(
    'mixed-system',
    animate,
    <>
      <p className="git-motion-thesis">
        One product, <strong>several styles</strong> — each where its trade-off fits.
      </p>
      <div className="http-mix">
        <div className="http-mix-lanes">
          {edges.map((e, i) => (
            <div className="http-mix-lane" key={e.client} data-i={i + 1}>
              <span className="http-mix-client">{e.client}</span>
              <span className="http-mix-wire">
                <span className="http-mix-style">{e.style}</span>
                <span className={`http-mix-pkt is-${e.dir}`}>{e.pkt}</span>
              </span>
            </div>
          ))}
        </div>
        <div className="http-mix-backend">
          <span className="http-mix-kicker">Your backend</span>
          <div className="http-mix-services">
            <span className="http-mix-svc">Trips</span>
            <span className="http-mix-link">
              <i>gRPC</i>
            </span>
            <span className="http-mix-svc">Payments</span>
            <span className="http-mix-link">
              <i>gRPC</i>
            </span>
            <span className="http-mix-svc">Notify</span>
          </div>
          <small>internal calls stay fast and typed</small>
        </div>
      </div>
      <p className="git-motion-footnote">Public edge speaks REST / GraphQL / sockets · inside speaks gRPC</p>
    </>,
  );
}

type WireLine = { text: React.ReactNode; tag: string; blank?: boolean };

const WIRE_REQUEST: WireLine[] = [
  {
    text: (
      <>
        <b className="http-wire-hl">GET</b> <b className="http-wire-hl">/trips</b> HTTP/1.1
      </>
    ),
    tag: 'method · path · version',
  },
  { text: 'Host: api.example.com', tag: 'header' },
  { text: 'Accept: application/json', tag: 'header' },
  { text: '', tag: 'blank line — headers end', blank: true },
];

const WIRE_RESPONSE: WireLine[] = [
  {
    text: (
      <>
        HTTP/1.1 <b className="http-wire-hl">200 OK</b>
      </>
    ),
    tag: 'version · status',
  },
  { text: 'Content-Type: application/json', tag: 'how to read the body' },
  { text: 'Content-Length: 27', tag: 'body size in bytes' },
  { text: '', tag: 'blank line — body next', blank: true },
  { text: '[{"id":42,"city":"Pune"}]', tag: 'body' },
];

function WireCard({
  kicker,
  lines,
  offset,
  side,
}: {
  kicker: string;
  lines: WireLine[];
  offset: number;
  side: 'req' | 'res';
}): JSX.Element {
  return (
    <div className={`http-wire-card http-wire-card--${side}`}>
      <span className="http-wire-kicker">{kicker}</span>
      <ol className="http-wire-lines">
        {lines.map((line, i) => (
          <li
            key={line.tag + i}
            className={line.blank ? 'is-blank' : undefined}
            data-l={offset + i + 1}
          >
            <code>{line.blank ? '↵' : line.text}</code>
            <small>{line.tag}</small>
          </li>
        ))}
      </ol>
    </div>
  );
}

function WireMessageAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'wire-message',
    animate,
    <>
      <p className="git-motion-thesis">
        On the wire, HTTP is just <strong>two small text messages</strong> with the same layout.
      </p>
      <div className="http-wire">
        <WireCard kicker="Request · client → server" lines={WIRE_REQUEST} offset={0} side="req" />
        <WireCard kicker="Response · server → client" lines={WIRE_RESPONSE} offset={4} side="res" />
      </div>
      <p className="git-motion-footnote">First line · headers · blank line · body — both ways</p>
    </>,
  );
}

function ServerListenAnim({ animate }: { animate: boolean }): JSX.Element {
  const clients = [
    { name: 'Browser', req: 'GET /trips' },
    { name: 'Phone app', req: 'POST /trips' },
    { name: 'Another service', req: 'GET /health' },
  ];
  return shell(
    'server-listen',
    animate,
    <>
      <p className="git-motion-thesis">
        A server is a program that <strong>claims a port</strong> and <strong>loops forever</strong>,
        answering whoever knocks.
      </p>
      <div className="http-listen">
        <div className="http-listen-callers" aria-hidden>
          {clients.map((c, i) => (
            <div className="http-listen-caller" key={c.name} data-i={i + 1}>
              <span className="http-listen-client">{c.name}</span>
              <span className="http-listen-wire">
                <span className="http-listen-packet">{c.req}</span>
              </span>
            </div>
          ))}
        </div>
        <div className="http-listen-machine">
          <div className="http-listen-port">
            <strong>:8000</strong>
            <em>listening</em>
          </div>
          <ol className="http-listen-loop">
            <li data-s="1">accept</li>
            <li data-s="2">read request</li>
            <li data-s="3">run handler</li>
            <li data-s="4">send response</li>
          </ol>
        </div>
      </div>
      <p className="git-motion-footnote">Different callers, one door, the same loop every time</p>
    </>,
  );
}

function UvicornRunAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'uvicorn-run',
    animate,
    <>
      <p className="git-motion-thesis">
        <code>uvicorn.run(app, port=8000)</code> turns a script into a process that{' '}
        <strong>never exits on its own</strong>.
      </p>
      <div className="http-uv">
        <div className="http-uv-term">
          <div className="http-uv-bar">
            <span />
            <span />
            <span />
            <em>terminal</em>
          </div>
          <code data-t="1">$ python main.py</code>
          <code data-t="2">INFO: Started server process [4821]</code>
          <code data-t="3">
            INFO: Uvicorn running on <b>http://0.0.0.0:8000</b>
          </code>
          <code data-t="4">
            INFO: 127.0.0.1 - &quot;GET /health HTTP/1.1&quot; <b>200 OK</b>
          </code>
          <code data-t="5" className="http-uv-cursor">
            ▍
          </code>
        </div>
        <ol className="http-uv-steps">
          <li data-s="1">
            <b>1</b>
            <span>
              <strong>Claim the port</strong>
              <small>OS hands 0.0.0.0:8000 to this process</small>
            </span>
          </li>
          <li data-s="2">
            <b>2</b>
            <span>
              <strong>Wait — forever</strong>
              <small>the prompt never comes back</small>
            </span>
          </li>
          <li data-s="3">
            <b>3</b>
            <span>
              <strong>Bytes in → request</strong>
              <small>parse text, call your handler</small>
            </span>
          </li>
          <li data-s="4">
            <b>4</b>
            <span>
              <strong>Return value → bytes out</strong>
              <small>status, headers, JSON body</small>
            </span>
          </li>
        </ol>
      </div>
      <p className="git-motion-footnote">Ctrl+C stops the loop and frees port 8000</p>
    </>,
  );
}

function SameCallAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'same-call',
    animate,
    <>
      <p className="git-motion-thesis">
        curl and your frontend send <strong>the same request</strong>. The backend cannot tell them
        apart.
      </p>
      <div className="http-same">
        <div className="http-same-callers">
          <div className="http-same-col is-curl">
            <div className="http-same-caller">
              <span className="http-same-kicker">Terminal</span>
              <code>$ curl localhost:8000/trips</code>
              <pre className="http-same-result">[{'{'}&quot;id&quot;:42,&quot;city&quot;:&quot;Pune&quot;{'}'}]</pre>
            </div>
            <div className="http-same-wire" aria-hidden>
              <span className="http-same-pkt is-out">GET /trips</span>
              <span className="http-same-pkt is-back">200 · JSON</span>
            </div>
          </div>
          <div className="http-same-col is-ui">
            <div className="http-same-caller">
              <span className="http-same-kicker">Frontend · browser</span>
              <code>fetch(&quot;/trips&quot;)</code>
              <ul className="http-same-result">
                <li>
                  <span>Pune</span>
                  <small>trip #42</small>
                </li>
              </ul>
            </div>
            <div className="http-same-wire" aria-hidden>
              <span className="http-same-pkt is-out">GET /trips</span>
              <span className="http-same-pkt is-back">200 · JSON</span>
            </div>
          </div>
        </div>
        <div className="http-same-server">
          <span className="http-same-kicker">Backend</span>
          <strong>:8000</strong>
          <small>same handler, same answer</small>
        </div>
      </div>
      <p className="git-motion-footnote">curl prints the answer · the frontend draws it</p>
    </>,
  );
}

function ResourceTreeAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'resource-tree',
    animate,
    <>
      <p className="git-motion-thesis">
        Start from the <strong>nouns in the product</strong>. Each noun becomes a URL.
      </p>
      <div className="http-rtree">
        <div className="http-rtree-nouns">
          <span className="http-rtree-kicker">Product</span>
          {['trips', 'stops', 'profiles'].map((n, i) => (
            <em key={n} data-i={i + 1}>
              {n}
            </em>
          ))}
        </div>
        <div className="http-rtree-arrow" aria-hidden>
          →
        </div>
        <div className="http-rtree-urls">
          <span className="http-rtree-kicker">API paths</span>
          <code data-i="1">/trips</code>
          <code data-i="1b" className="is-child">
            /trips/42
          </code>
          <code data-i="2" className="is-child is-deep">
            /trips/42/stops
          </code>
          <code data-i="3">/profiles/me</code>
        </div>
      </div>
      <p className="git-motion-footnote">Collections, items, nesting only when ownership is clear</p>
    </>,
  );
}

function WhereDataGoesAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'where-data',
    animate,
    <>
      <p className="git-motion-thesis">
        One request, <strong>three places</strong> for data — each with a different job.
      </p>
      <div className="http-wdata">
        <div className="http-wdata-line" data-band="path">
          <span className="http-wdata-label">Path</span>
          <code>
            PATCH <b>/trips/42</b>
          </code>
          <small>which thing</small>
        </div>
        <div className="http-wdata-line" data-band="query">
          <span className="http-wdata-label">Query</span>
          <code>
            <b>?notify=true</b>
          </code>
          <small>shape / flags</small>
        </div>
        <div className="http-wdata-line" data-band="body">
          <span className="http-wdata-label">Body</span>
          <code>{'{ "city": "Pune" }'}</code>
          <small>the change</small>
        </div>
      </div>
      <p className="git-motion-footnote">Path identifies · query shapes · body carries creates and updates</p>
    </>,
  );
}

function MethodGridAnim({ animate }: { animate: boolean }): JSX.Element {
  const cells: Array<{ m: string; p: string; job: string; i: number }> = [
    { m: 'GET', p: '/trips', job: 'list', i: 1 },
    { m: 'POST', p: '/trips', job: 'create', i: 2 },
    { m: 'GET', p: '/trips/42', job: 'read one', i: 3 },
    { m: 'PATCH', p: '/trips/42', job: 'update', i: 4 },
    { m: 'DELETE', p: '/trips/42', job: 'remove', i: 5 },
  ];
  return shell(
    'method-grid',
    animate,
    <>
      <p className="git-motion-thesis">
        Same paths; the <strong>method</strong> selects the job.
      </p>
      <div className="http-mgrid">
        {cells.map((c) => (
          <div className="http-mgrid-cell" key={c.i} data-i={c.i}>
            <code>
              <b>{c.m}</b> {c.p}
            </code>
            <span>{c.job}</span>
          </div>
        ))}
        <div className="http-mgrid-legend">
          <span className="is-safe">GET · safe</span>
          <span>POST · not idempotent</span>
          <span>PATCH / DELETE · usually idempotent</span>
        </div>
      </div>
      <p className="git-motion-footnote">Safe means “does not change stored data”</p>
    </>,
  );
}

function StatusPromiseAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'status-promise',
    animate,
    <>
      <p className="git-motion-thesis">
        A <strong>2xx</strong> status is a promise — not a polite “thanks for trying.”
      </p>
      <div className="http-sprom">
        <div className="http-sprom-panel is-lie" data-side="lie">
          <span className="http-sprom-kicker">Lie</span>
          <code>200 OK · “Saved”</code>
          <div className="http-sprom-store is-empty">store · empty</div>
          <small>UI celebrates · refresh shows nothing</small>
        </div>
        <div className="http-sprom-panel is-ok" data-side="ok">
          <span className="http-sprom-kicker">Honest</span>
          <code>201 Created</code>
          <code className="http-sprom-loc">Location: /trips/42</code>
          <div className="http-sprom-store is-full">GET /trips/42 · row exists</div>
          <small>status · header · store agree</small>
        </div>
      </div>
      <p className="git-motion-footnote">Or return a non-2xx with a clear error body</p>
    </>,
  );
}

function ContractDriftAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'contract-drift',
    animate,
    <>
      <p className="git-motion-thesis">
        Without a shared document, each side invents a <strong>dialect</strong>.
      </p>
      <div className="http-cdrift">
        <div className="http-cdrift-panel is-bad" data-phase="1">
          <span className="http-cdrift-kicker">Guessing</span>
          <div className="http-cdrift-sides">
            <div>
              <strong>Frontend expects</strong>
              <code>{'{ id, title }'}</code>
            </div>
            <div>
              <strong>Backend returns</strong>
              <code>{'{ ticketId, subject }'}</code>
            </div>
          </div>
          <em>fields do not line up</em>
        </div>
        <div className="http-cdrift-panel is-good" data-phase="2">
          <span className="http-cdrift-kicker">Shared contract</span>
          <div className="http-cdrift-file">openapi.yaml</div>
          <div className="http-cdrift-sides is-aligned">
            <div>
              <strong>Frontend</strong>
              <small>reads the file</small>
            </div>
            <div>
              <strong>Backend</strong>
              <small>implements the file</small>
            </div>
          </div>
          <em>one list of paths · bodies · statuses</em>
        </div>
      </div>
      <p className="git-motion-footnote">Write the deal first — then both sides code against it</p>
    </>,
  );
}

function OpenapiAnatomyAnim({ animate }: { animate: boolean }): JSX.Element {
  const parts = [
    { id: 'info', label: 'info', detail: 'title · version' },
    { id: 'paths', label: 'paths', detail: '/tickets · /tickets/{id}' },
    { id: 'op', label: 'operation', detail: 'post · get · …' },
    { id: 'body', label: 'requestBody', detail: 'JSON shape under the method' },
    { id: 'res', label: 'responses', detail: '201 · 422 · 404 (+ body shape)' },
  ];
  return shell(
    'openapi-anatomy',
    animate,
    <>
      <p className="git-motion-thesis">
        Read an OpenAPI file <strong>top to bottom</strong> — same spine every time.
      </p>
      <ol className="http-oapi">
        {parts.map((p, i) => (
          <li key={p.id} data-i={i + 1}>
            <b>{i + 1}</b>
            <span>
              <strong>{p.label}</strong>
              <small>{p.detail}</small>
            </span>
          </li>
        ))}
      </ol>
      <p className="git-motion-footnote">Paths → methods → requestBody → responses (components optional)</p>
    </>,
  );
}

function SchemaGateAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'schema-gate',
    animate,
    <>
      <p className="git-motion-thesis">
        At runtime the contract is a <strong>gate</strong> — bad input never reaches the handler.
      </p>
      <div className="http-sgate">
        <div className="http-sgate-req is-bad" data-flow="1">
          <code>POST /tickets</code>
          <code className="is-payload">{'{ "title": 123 }'}</code>
          <small>wrong type</small>
        </div>
        <div className="http-sgate-gate">
          <span>schema</span>
          <em>validate</em>
        </div>
        <div className="http-sgate-out is-reject" data-flow="1">
          <code>422</code>
          <small>handler not called</small>
        </div>
        <div className="http-sgate-req is-good" data-flow="2">
          <code>POST /tickets</code>
          <code className="is-payload">{'{ "title": "Printer jam", "severity": "high" }'}</code>
          <small>valid</small>
        </div>
        <div className="http-sgate-gate is-pass">
          <span>schema</span>
          <em>ok</em>
        </div>
        <div className="http-sgate-out is-pass" data-flow="2">
          <code>handler → 201</code>
          <small>store updates</small>
        </div>
      </div>
      <p className="git-motion-footnote">Validate before you mutate</p>
    </>,
  );
}

function OffsetDriftAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'offset-drift',
    animate,
    <>
      <p className="git-motion-thesis">
        Offset says “skip <strong>N</strong> stops.” New inserts change which stops those counts mean.
      </p>
      <div className="http-odrift">
        <div className="http-odrift-col" data-phase="1">
          <span className="http-odrift-kicker">Page 1 · offset 0</span>
          <ol>
            <li>Panaji</li>
            <li>Calangute</li>
            <li>Anjuna</li>
          </ol>
        </div>
        <div className="http-odrift-insert">seed adds Baga ↑</div>
        <div className="http-odrift-col is-bad" data-phase="2">
          <span className="http-odrift-kicker">Page 2 · offset 3</span>
          <ol>
            <li className="is-dup">Anjuna again</li>
            <li>Vagator</li>
            <li>Morjim</li>
          </ol>
        </div>
      </div>
      <p className="git-motion-footnote">An insert above repeats a stop · a delete above skips one</p>
    </>,
  );
}

function CursorBookmarkAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'cursor-bookmark',
    animate,
    <>
      <p className="git-motion-thesis">
        A cursor bookmarks a <strong>sort position</strong> — not “page 3.”
      </p>
      <div className="http-cbook">
        <ol className="http-cbook-list">
          <li data-i="1">Baga · new</li>
          <li data-i="2">Panaji</li>
          <li data-i="3">Calangute</li>
          <li className="is-mark" data-i="4">
            Anjuna · bookmark
          </li>
          <li data-i="5">Vagator · next page starts here</li>
          <li data-i="6">Morjim</li>
        </ol>
        <div className="http-cbook-note">
          <code>next_cursor</code>
          <small>after Anjuna · inserts above stay above</small>
        </div>
      </div>
      <p className="git-motion-footnote">Opaque to clients · tied to the same filters</p>
    </>,
  );
}

function RetryIdempotentAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'retry-idempotent',
    animate,
    <>
      <p className="git-motion-thesis">
        A timed-out <strong>POST</strong> may already have created the row — retries need a key.
      </p>
      <div className="http-ridem">
        <div className="http-ridem-panel is-bad">
          <span className="http-ridem-kicker">No key</span>
          <code>POST /orders</code>
          <code>POST /orders</code>
          <em>two rows</em>
        </div>
        <div className="http-ridem-panel is-ok">
          <span className="http-ridem-kicker">Idempotency-Key: abc</span>
          <code>POST → 201 · Location</code>
          <code>POST → replay 201</code>
          <em>one row</em>
        </div>
      </div>
      <p className="git-motion-footnote">Same key + different body → error, not a second create</p>
    </>,
  );
}

function RateBucketAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'rate-bucket',
    animate,
    <>
      <p className="git-motion-thesis">
        A <strong>token bucket</strong> refills over time — empty means <code>429</code>.
      </p>
      <div className="http-rbucket">
        <div className="http-rbucket-tank">
          <span className="http-rbucket-fill" />
          <span className="http-rbucket-tokens">● ● ● ○ ○</span>
        </div>
        <ol className="http-rbucket-steps">
          <li data-s="1">request spends a token</li>
          <li data-s="2">bucket refills slowly</li>
          <li data-s="3">
            empty → <code>429</code> + <code>Retry-After</code>
          </li>
        </ol>
      </div>
      <p className="git-motion-footnote">Limit per client · signal clearly · back off with jitter</p>
    </>,
  );
}

function LostUpdateAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'lost-update',
    animate,
    <>
      <p className="git-motion-thesis">
        Two writers on a stale read — <strong>last write wins</strong> unless you check versions.
      </p>
      <div className="http-lupd">
        <div className="http-lupd-lane" data-i="1">
          <strong>Tab A</strong>
          <code>GET → v1</code>
          <code>PATCH note=hello</code>
          <em>saved</em>
        </div>
        <div className="http-lupd-lane" data-i="2">
          <strong>Tab B</strong>
          <code>GET → v1</code>
          <code>PATCH note=world</code>
          <em className="is-warn">overwrites A</em>
        </div>
        <div className="http-lupd-fix">
          <span>With If-Match</span>
          <code>412 Precondition Failed</code>
        </div>
      </div>
      <p className="git-motion-footnote">ETag on read · If-Match on write · conflict becomes loud</p>
    </>,
  );
}

function AdditiveVersionAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'additive-version',
    animate,
    <>
      <p className="git-motion-thesis">
        <strong>Add</strong> optional fields safely. <strong>Rename</strong> only behind a version.
      </p>
      <div className="http-aver">
        <div className="http-aver-card">
          <span className="http-aver-kicker">Same JSON</span>
          <code>{'{ "id": 1, "title": "Mug", "color": "blue" }'}</code>
          <small className="is-new">color · new optional field</small>
        </div>
        <div className="http-aver-clients">
          <div data-i="1">
            <strong>Old client</strong>
            <em>ignores color</em>
          </div>
          <div data-i="2">
            <strong>New client</strong>
            <em>uses color</em>
          </div>
        </div>
        <div className="http-aver-break">
          <code>title → name</code>
          <span>breaking · needs /v2 or Sunset</span>
        </div>
      </div>
      <p className="git-motion-footnote">Teach clients to ignore fields they do not know</p>
    </>,
  );
}

function SseStreamAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'sse-stream',
    animate,
    <>
      <p className="git-motion-thesis">
        One <strong>GET</strong>, a long-lived response, events dripping down the wire.
      </p>
      <div className="http-sse">
        <div className="http-sse-pipe">
          <span className="http-sse-evt" data-i="1">
            event: order.updated
          </span>
          <span className="http-sse-evt is-keep" data-i="2">
            : keepalive
          </span>
          <span className="http-sse-evt" data-i="3">
            event: order.updated
          </span>
        </div>
        <div className="http-sse-meta">
          <code>text/event-stream</code>
          <small>connection stays open</small>
        </div>
      </div>
      <p className="git-motion-footnote">Blank line ends each event · comments keep proxies awake</p>
    </>,
  );
}

function SseResumeAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'sse-resume',
    animate,
    <>
      <p className="git-motion-thesis">
        After a drop, <strong>Last-Event-ID</strong> asks the server to catch you up.
      </p>
      <div className="http-sres">
        <div className="http-sres-step" data-i="1">
          <strong>1</strong>
          <span>saw id 17 · connection drops</span>
        </div>
        <div className="http-sres-step" data-i="2">
          <strong>2</strong>
          <span>
            reconnect · <code>Last-Event-ID: 17</code>
          </span>
        </div>
        <div className="http-sres-step" data-i="3">
          <strong>3</strong>
          <span>replay 18 · 19 from buffer</span>
        </div>
      </div>
      <p className="git-motion-footnote">If the buffer rolled past — force a full refresh</p>
    </>,
  );
}

function AuthnAuthzAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'authn-authz',
    animate,
    <>
      <p className="git-motion-thesis">
        Two gates: <strong>who are you?</strong> then <strong>may you?</strong>
      </p>
      <div className="http-aaz">
        <div className="http-aaz-gate" data-i="1">
          <strong>AuthN</strong>
          <small>who?</small>
          <code>401</code> if missing
        </div>
        <span className="http-aaz-arrow">→</span>
        <div className="http-aaz-gate" data-i="2">
          <strong>AuthZ</strong>
          <small>may you?</small>
          <code>403</code> if denied
        </div>
        <span className="http-aaz-arrow">→</span>
        <div className="http-aaz-gate is-ok" data-i="3">
          <strong>Handler</strong>
          <small>do the work</small>
        </div>
      </div>
      <p className="git-motion-footnote">Different failures · different status codes</p>
    </>,
  );
}

function SessionVsTokenAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'session-vs-token',
    animate,
    <>
      <p className="git-motion-thesis">
        Sessions remember on the <strong>server</strong>. Tokens carry proof in the{' '}
        <strong>request</strong>.
      </p>
      <div className="http-svt">
        <div className="http-svt-panel">
          <span className="http-svt-kicker">Session</span>
          <code>Cookie: sid=…</code>
          <em>lookup store → user 7</em>
          <small>easy revoke</small>
        </div>
        <div className="http-svt-panel">
          <span className="http-svt-kicker">Bearer token</span>
          <code>Authorization: Bearer …</code>
          <em>verify signature · exp</em>
          <small>short-lived</small>
        </div>
      </div>
      <p className="git-motion-footnote">Expire with a clear 401 and a documented recovery path</p>
    </>,
  );
}

function CorsBrowserAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'cors-browser',
    animate,
    <>
      <p className="git-motion-thesis">
        Same bytes on the wire — the <strong>browser</strong> decides if the page may read them.
      </p>
      <div className="http-cors">
        <div className="http-cors-panel">
          <span className="http-cors-kicker">curl</span>
          <code>200 · JSON visible</code>
        </div>
        <div className="http-cors-panel is-browser">
          <span className="http-cors-kicker">Browser</span>
          <code>Origin: https://app.example</code>
          <em>needs Access-Control-Allow-Origin</em>
          <small>else page sees “blocked”</small>
        </div>
      </div>
      <p className="git-motion-footnote">Credentials need an explicit origin — not *</p>
    </>,
  );
}

function CsrfBlockAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'csrf-block',
    animate,
    <>
      <p className="git-motion-thesis">
        The browser sends cookies for you — so prove the request was <strong>intentional</strong>.
      </p>
      <div className="http-csrf">
        <div className="http-csrf-panel is-bad">
          <span className="http-csrf-kicker">Evil site</span>
          <code>POST /orders · cookie attached</code>
          <em>blocked · SameSite / CSRF token</em>
        </div>
        <div className="http-csrf-panel is-ok">
          <span className="http-csrf-kicker">Your app</span>
          <code>POST + token + same site</code>
          <em>allowed</em>
        </div>
      </div>
      <p className="git-motion-footnote">HttpOnly · Secure · SameSite shrink the blast radius</p>
    </>,
  );
}

function OwnershipGateAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'ownership-gate',
    animate,
    <>
      <p className="git-motion-thesis">
        Same route, different user → <strong>different decision</strong>.
      </p>
      <div className="http-own">
        <div className="http-own-row is-ok" data-i="1">
          <strong>User A</strong>
          <code>PATCH /orders/42</code>
          <em>owner · allowed</em>
        </div>
        <div className="http-own-row is-bad" data-i="2">
          <strong>User B</strong>
          <code>PATCH /orders/42</code>
          <em>403 or 404</em>
        </div>
      </div>
      <p className="git-motion-footnote">Authorize the id — not only “is logged in”</p>
    </>,
  );
}

function EveryDoorAnim({ animate }: { animate: boolean }): JSX.Element {
  return shell(
    'every-door',
    animate,
    <>
      <p className="git-motion-thesis">
        One permission policy — <strong>every entry point</strong>.
      </p>
      <div className="http-edoors">
        {['REST write', 'SSE stream', 'Idempotent retry'].map((d, i) => (
          <div className="http-edoors-door" key={d} data-i={i + 1}>
            <span>{d}</span>
            <em>→ authz</em>
          </div>
        ))}
        <div className="http-edoors-core">permission check</div>
      </div>
      <p className="git-motion-footnote">Lists, streams, and replays — no side doors</p>
    </>,
  );
}

export const HTTP_APIS_ANIM_MAP = {
  'http-style-layers': StyleLayersAnim,
  'http-same-job-styles': SameJobStylesAnim,
  'http-era-timeline': EraTimelineAnim,
  'http-mixed-system': MixedSystemAnim,
  'http-wire-message': WireMessageAnim,
  'http-server-listen': ServerListenAnim,
  'http-uvicorn-run': UvicornRunAnim,
  'http-same-call': SameCallAnim,
  'http-resource-tree': ResourceTreeAnim,
  'http-where-data-goes': WhereDataGoesAnim,
  'http-method-grid': MethodGridAnim,
  'http-status-promise': StatusPromiseAnim,
  'http-contract-drift': ContractDriftAnim,
  'http-openapi-anatomy': OpenapiAnatomyAnim,
  'http-schema-gate': SchemaGateAnim,
  'http-offset-drift': OffsetDriftAnim,
  'http-cursor-bookmark': CursorBookmarkAnim,
  'http-retry-idempotent': RetryIdempotentAnim,
  'http-rate-bucket': RateBucketAnim,
  'http-lost-update': LostUpdateAnim,
  'http-additive-version': AdditiveVersionAnim,
  'http-sse-stream': SseStreamAnim,
  'http-sse-resume': SseResumeAnim,
  'http-authn-authz': AuthnAuthzAnim,
  'http-session-vs-token': SessionVsTokenAnim,
  'http-cors-browser': CorsBrowserAnim,
  'http-csrf-block': CsrfBlockAnim,
  'http-ownership-gate': OwnershipGateAnim,
  'http-every-door': EveryDoorAnim,
};

export type HttpApisReadingFigureAnimation = Extract<
  ReadingFigureAnimation,
  keyof typeof HTTP_APIS_ANIM_MAP
>;
