/** HTTP & APIs readings from B4 onward (Ch2–5). Imported by httpApisReadings.ts */
import type { K8sReading } from './k8sReadings';

/**
 * Numbering after Ch1 (B0–B2; former B3 OpenAPI merged into B2):
 * B4–B5 Ch2 · B6 Ch3 · B7–B9 Ch4 (no Capstone blog — labs practice there)
 */
export const HTTP_APIS_READINGS_B5_B12: K8sReading[] = [
  {
    id: 'data-that-keeps-moving',
    slug: 'data-that-keeps-moving',
    trackId: 'B4',
    eyebrow: '',
    title: 'Data that keeps moving: paging and concurrent edits',
    showBlogStamp: true,
    gatedByChallengeId: 'api-06-paging-fixtures-that-keep-changing',
    lede:
      'A trip timeline grows while you scroll. Two tabs edit the same trip at once. Both problems are the same shape: the world moved between your read and your next action. This post covers cursor paging for stable stop lists, and ETags so stale writes fail out loud instead of silently winning.',
    sections: [
      {
        id: 'why-page',
        title: 'Why page at all',
        body: [
          'Returning every stop in one response does not scale: huge payloads, memory spikes, and a UI that only needs twenty items still pays for thousands. **Paging** returns a slice plus a way to ask for the next slice. A **limit** belongs in the contract — default, maximum, and a clear error when the client asks for too much.',
        ],
      },
      {
        id: 'offset-drift',
        title: 'Offset paging drifts under inserts',
        body: [
          'Offset paging says “skip the first *N* stops, then take *limit*.” That works when the list is frozen. When a seed importer adds stops **above** the window while you scroll, the same stop can appear on two pages — or a stop can vanish between pages.',
        ],
        figure: {
          animation: 'http-offset-drift',
          animate: true,
          imageAlt:
            'Page 1 shows Panaji, Calangute, Anjuna. A new stop is inserted at the top and shifts everything down. Page 2 then starts with Anjuna again, followed by Vagator and Morjim.',
          caption:
            'Offset is a count of stops. Inserts change which stops those counts point at.',
          flush: true,
        },
      },
      {
        id: 'cursors',
        title: 'A cursor is a bookmark, not a page number',
        body: [
          'A **cursor** encodes “I have already seen everything up to this sort position.” The next page asks for stops **after** that position. Inserts above the bookmark do not pull old stops back into view.',
          'Cursors need a **stable, unique sort order** — often `(created_at, id)`. Treat the cursor string as **opaque**: clients send it back unchanged. A cursor belongs to one filter set — reusing it with different filters is an error. Omit `next_cursor` on the last page.',
        ],
        figure: {
          animation: 'http-cursor-bookmark',
          animate: true,
          imageAlt:
            'A bookmark sits after Anjuna. New stops insert above. The next page still starts after Anjuna.',
          caption:
            'The cursor remembers a place in the ordered list, not “page 3.”',
          flush: true,
        },
      },
      {
        id: 'lost-update',
        title: 'Concurrent edits: lost updates',
        body: [
          'The same “world moved” problem hits writes. Tab A and tab B both `GET` an order, both `PATCH`, and the last write silently overwrites the other — no error, just missing edits.',
        ],
        figure: {
          animation: 'http-lost-update',
          animate: true,
          imageAlt:
            'Two tabs read v1. Tab A saves note=hello. Tab B saves note=world from stale v1 and overwrites A. With If-Match, B gets 412.',
          caption:
            'Last write wins hides the conflict. If-Match makes the stale write fail out loud.',
          flush: true,
        },
      },
      {
        id: 'etags',
        title: 'ETags and If-Match',
        body: [
          'An **ETag** is a version fingerprint for the current representation. On write, send **`If-Match: <etag>`**. If the resource changed since the read, the server answers **`412 Precondition Failed`**. Some APIs require the header (`428`) so clients cannot skip the check.',
          'The same ETag powers caching: **`If-None-Match`** on `GET` can yield **`304 Not Modified`**.',
        ],
        bullets: [
          '**Read** — response includes `ETag`.',
          '**Write** — send that value in `If-Match`.',
          '**Mismatch** — `412`; client re-reads and decides.',
        ],
        callout: {
          kind: 'idea',
          title: 'Same theme, two tools',
          body: [
            'Cursors keep *reads* stable while the list moves. ETags keep *writes* honest when another client moved first.',
            'Both replace “hope nothing changed” with an explicit position or version.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'Paging and ETags assume each logical action happens once. Networks and impatient clients send the same write again — and APIs still need to grow fields without breaking old apps. That is the next post.',
        ],
      },
    ],
    takeaways: [
      'Offset pages drift under inserts; cursor paging bookmarks a unique sort position.',
      'Keep cursors opaque and tied to the same filters; omit next_cursor on the last page.',
      'Lost updates happen when two writers patch from a stale read.',
      'ETag + If-Match turn silent overwrites into 412 conflicts the client can handle.',
    ],
    relatedLabs: [
      {
        challengeId: 'api-06-paging-fixtures-that-keep-changing',
        label: 'Page the Stop Timeline',
      },
      {
        challengeId: 'api-08-two-organisers-one-fixture',
        label: 'Add ETags for Concurrent Edits',
      },
    ],
  },

  {
    id: 'retries-limits-and-evolution',
    slug: 'retries-limits-and-evolution',
    trackId: 'B5',
    eyebrow: '',
    title: 'Retries, rate limits, and evolving the API',
    showBlogStamp: true,
    gatedByChallengeId: 'api-07-the-four-counted-twice',
    lede:
      'A timeout does not say whether the server acted — so clients retry. One client can flood you. And shipping a field rename can break old apps overnight. This post covers idempotent writes, rate limits, and how to change a contract without a surprise outage.',
    sections: [
      {
        id: 'at-least-once',
        title: 'At-least-once delivery',
        body: [
          'A timeout is not a failure report. The request may have created the order before the response was lost. Blind retries of `POST` create **duplicates**. Safe methods (`GET`) can retry freely; non-idempotent writes need a plan.',
        ],
        table: {
          headers: ['Method', 'Retry without extra care?'],
          rows: [
            ['GET', 'Yes — safe and idempotent'],
            ['PUT / DELETE', 'Usually yes — same end state'],
            ['PATCH that *sets* fields', 'Usually yes'],
            ['POST create', 'No — needs an idempotency key or a natural unique key'],
          ],
        },
      },
      {
        id: 'idempotency-keys',
        title: 'Idempotency keys',
        body: [
          'The client sends a unique **Idempotency-Key** on a create. The server stores the **first** response for that key and **replays** it on duplicates — including concurrent duplicates. Same key with a **different body** is an error. Document what a second `DELETE` returns once the resource is already gone.',
        ],
        figure: {
          animation: 'http-retry-idempotent',
          animate: true,
          imageAlt:
            'Left: two POSTs without a key create two orders. Right: the same Idempotency-Key replays the first 201 — one row in the store.',
          caption:
            'Without a key, retries double. With a key, the second call is a replay.',
          flush: true,
        },
      },
      {
        id: 'rate-limits',
        title: 'When one client floods you',
        body: [
          '**Rate limits** cap how many requests a client may send in a window. When the budget is spent, answer **`429 Too Many Requests`** with **`Retry-After`**. A **token bucket** is a simple mental model: tokens refill over time; empty bucket → `429`. Good clients back off with jitter.',
        ],
        figure: {
          animation: 'http-rate-bucket',
          animate: true,
          imageAlt:
            'A token bucket drains as requests arrive, refills slowly, then returns 429 Retry-After when empty.',
          caption:
            'Limit per client. Signal clearly. Let good clients wait instead of hammering.',
          flush: true,
        },
      },
      {
        id: 'versioning',
        title: 'Evolving the contract without breakage',
        body: [
          '**Additive** changes are usually safe: new optional fields, new endpoints. Teach clients to **ignore unknown fields**. **Breaking** changes rename, remove, or change meaning — do those behind `/v2`, a version header, or a media type, and give old clients time with **`Deprecation`** / **`Sunset`** headers.',
        ],
        figure: {
          animation: 'http-additive-version',
          animate: true,
          imageAlt:
            'Old and new clients read the same JSON with a new optional field. A breaking rename is marked as needing a version bump.',
          caption:
            'Add fields carefully. Rename only behind a version or a long deprecation.',
          flush: true,
        },
        callout: {
          kind: 'tip',
          title: 'Headers that travel with this chapter',
          body: [
            '`Idempotency-Key` protects one logical write across retries. `Retry-After` protects the server across too many requests.',
            'Versioning protects *old clients* across time — different pressure, same idea: make the rules visible on the wire.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'So far every update waited for the client to ask. Live UIs need the server to push: the next post is Server-Sent Events.',
        ],
      },
    ],
    takeaways: [
      'Timeouts are ambiguous — assume writes may have succeeded before retrying POST.',
      'Idempotency-Key stores and replays the first create; reject key reuse with a different body.',
      'Rate limits return 429 with Retry-After; token buckets are a simple mental model.',
      'Prefer additive API changes; breaking changes need an explicit version or dated deprecation.',
    ],
    relatedLabs: [
      {
        challengeId: 'api-07-the-four-counted-twice',
        label: 'Make Stop Writes Safe to Retry',
      },
      {
        challengeId: 'api-09-overs-is-not-a-number',
        label: 'Ship v2 Without Breaking Old Tabs',
      },
    ],
  },

  {
    id: 'sse-live-updates',
    slug: 'sse-live-updates',
    trackId: 'B6',
    eyebrow: '',
    title: 'Live updates over HTTP: Server-Sent Events',
    showBlogStamp: true,
    gatedByChallengeId: 'api-13-live-score-without-refresh',
    lede:
      'Sometimes the interesting news is on the server — a score changed, an order shipped, a teammate edited a doc — and the client should learn about it without pressing refresh. Ordinary HTTP only answers when the client asks. This post starts from that gap, how teams first filled it, and then how Server-Sent Events push updates while staying on HTTP.',
    sections: [
      {
        id: 'why-sse',
        title: 'The need: the server has news first',
        body: [
          'So far every exchange began the same way: the **client** asked, then the **server** answered. That fits “load this order” or “save this form.” It fits poorly when the **server** learns something first — a live board, a notification, another tab’s edit — and the open UI should update without the user asking again.',
          'Teams reached for two early answers to that gap.',
          '**Polling** — the client keeps sending ordinary requests on a timer (“anything new?” every few seconds). It uses the HTTP you already know, needs no special connection, and is easy to put behind any load balancer. The cost is waste: most polls return “nothing changed,” and the UI is only as fresh as the timer. Under many clients, those empty asks add up.',
          '**WebSockets** — when both sides must talk freely and often (chat, multiplayer, collaborative cursors), polling is the wrong tool. WebSockets start with an HTTP **upgrade**, then leave request/response behind for a long-lived, **two-way** pipe: either side can send a message at any moment. That power is real — and heavier: a different protocol, different ops story, and more than you need if the client mostly listens.',
          '**Server-Sent Events (SSE)** sit in the middle for the common case “server talks, client listens.” The client opens a normal `GET`; the server answers with `Content-Type: text/event-stream` and **keeps that response open**, writing events as they happen. You stay on HTTP. Browsers ship **`EventSource`** for this. Reach for WebSockets when the client must push often on the same connection; reach for SSE when one-way live updates are enough.',
        ],
      },
      {
        id: 'wire-format',
        title: 'The SSE wire format',
        body: [
          'Each event is a few text lines, then a blank line. Common fields: `event:` (name), `data:` (payload — often JSON), `id:` (event id for resume). Lines starting with `:` are comments — handy as heartbeats so proxies do not close an idle stream.',
        ],
        code: {
          language: 'text',
          code: `HTTP/1.1 200 OK
Content-Type: text/event-stream
Cache-Control: no-cache

id: 17
event: order.updated
data: {"id":42,"status":"shipped"}

: keepalive

id: 18
event: order.updated
data: {"id":42,"status":"delivered"}
`,
        },
        figure: {
          animation: 'http-sse-stream',
          animate: true,
          imageAlt:
            'A long-lived HTTP response streams events downward while the connection stays open.',
          caption:
            'One GET, many events. A blank line ends each event block.',
          flush: true,
        },
      },
      {
        id: 'resume',
        title: 'Resume after a drop',
        body: [
          'Connections die on flaky networks. `EventSource` reconnects automatically and sends **`Last-Event-ID`**. The server should **replay** buffered events after that id. Ids must only increase. If the buffer has rolled past, tell the client to do a full refresh.',
        ],
        figure: {
          animation: 'http-sse-resume',
          animate: true,
          imageAlt:
            'Stream drops after event 17. Client reconnects with Last-Event-ID 17. Server replays 18 and 19.',
          caption:
            'Last-Event-ID + a server buffer turns a blip into a catch-up, not a missing update.',
          flush: true,
        },
        callout: {
          kind: 'warn',
          title: 'Watch the proxies',
          body: [
            'Some proxies buffer responses and hold events. Disable buffering for event streams and send heartbeats.',
            'Auth, cookies, and timeouts apply for the whole life of the stream — it is still one HTTP request.',
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'Streams and writes both assume the caller is allowed to see or change the data. Next: identity — sessions, tokens, and how a “stateless” server remembers who you are.',
        ],
      },
    ],
    takeaways: [
      'SSE is a long-lived GET with text/event-stream — one-way server push on ordinary HTTP.',
      'Events are line-based blocks ended by a blank line; id: enables resume.',
      'Reconnect sends Last-Event-ID; the server replays from a buffer or forces a full refresh.',
      'Heartbeats and no-buffering headers keep intermediaries from killing quiet streams.',
    ],
    relatedLabs: [
      {
        challengeId: 'api-13-live-score-without-refresh',
        label: 'Push live updates over SSE',
      },
      {
        challengeId: 'api-14-fans-on-the-metro',
        label: 'Resume a stream after a drop',
      },
    ],
  },

  {
    id: 'who-is-asking-sessions-tokens',
    slug: 'who-is-asking-sessions-tokens',
    trackId: 'B7',
    eyebrow: '',
    title: 'Who is asking? Sessions, tokens, and logging in',
    showBlogStamp: true,
    gatedByChallengeId: 'api-14-fans-on-the-metro',
    lede:
      'HTTP forgets you between requests. Login turns “someone” into “a known user” and leaves a reusable proof for the next call. This post separates authentication from authorization, then compares server sessions with bearer tokens.',
    sections: [
      {
        id: 'authn-authz',
        title: 'Authentication vs authorization',
        body: [
          '**Authentication** answers “who are you?” **Authorization** answers “are you allowed to do this?” **`401`** means unauthenticated — we do not know who you are. **`403`** means we know who you are and still say no.',
        ],
        figure: {
          animation: 'http-authn-authz',
          animate: true,
          imageAlt:
            'A request passes Who are you? then May you? then the handler.',
          caption:
            'Identify first, then check permission. Different failures, different status codes.',
          flush: true,
        },
      },
      {
        id: 'login',
        title: 'Logging in',
        body: [
          'A login endpoint checks credentials. Passwords must be stored as **slow hashes** (never plain text). On success the server issues a **session id** in a cookie, or a **bearer token** in an `Authorization` header.',
        ],
      },
      {
        id: 'session-vs-token',
        title: 'Sessions vs tokens',
        body: [
          '**Server session:** the cookie holds a random id; the server looks up the user in its store. Logout deletes the row. Easy to revoke; needs shared session storage behind many servers.',
          '**Bearer token (often JWT):** the token carries claims; the server verifies a signature. No lookup on every request — but revocation is harder, so tokens stay **short-lived**, often with a refresh path.',
        ],
        figure: {
          animation: 'http-session-vs-token',
          animate: true,
          imageAlt:
            'Left: cookie session id looked up in a store. Right: Bearer token verified by signature.',
          caption:
            'Sessions remember on the server. Tokens carry proof in the request.',
          flush: true,
        },
        after: [
          'When credentials expire mid-use, clients should get a clear `401` and a documented way to refresh or log in again.',
        ],
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'Browsers add rules curl never sees: cookies, CORS, and CSRF. That is the next post.',
        ],
      },
    ],
    takeaways: [
      '401 means we do not know who you are; 403 means we know and still refuse.',
      'Login exchanges credentials for a reusable proof — session cookie or bearer token.',
      'Sessions are easy to revoke; tokens scale without a lookup but need short lifetimes.',
      'Expire loudly with 401 and a documented recovery path.',
    ],
    relatedLabs: [],
  },

  {
    id: 'browsers-cookies-cors-csrf',
    slug: 'browsers-cookies-cors-csrf',
    trackId: 'B8',
    eyebrow: '',
    title: 'Browsers and credentials: cookies, CORS, and CSRF',
    showBlogStamp: true,
    gatedByChallengeId: 'api-14-fans-on-the-metro',
    lede:
      'curl sends whatever you type. Browsers enforce the same-origin policy, attach cookies automatically, and block cross-site responses unless the server opts in. This post explains CORS, cookie flags, and CSRF.',
    sections: [
      {
        id: 'origin',
        title: 'Origins and the same-origin policy',
        body: [
          'An **origin** is scheme + host + port. Pages may freely talk to their own origin. Cross-origin responses are hidden from JavaScript unless the server sends **CORS** headers. curl does not care — which is why a request can work in the terminal and fail in the UI.',
        ],
        figure: {
          animation: 'http-cors-browser',
          animate: true,
          imageAlt:
            'curl receives JSON freely. A browser needs Access-Control-Allow-Origin to expose the body to the page.',
          caption:
            'Same bytes on the wire. The browser decides whether the page may read them.',
          flush: true,
        },
      },
      {
        id: 'cors',
        title: 'CORS in practice',
        body: [
          'The browser sends **`Origin`**. The server may answer with **`Access-Control-Allow-Origin`**. Complex requests trigger a preflight **`OPTIONS`**. Once cookies or `Authorization` are involved, `Allow-Origin: *` is not enough — name the origin and allow credentials explicitly.',
        ],
      },
      {
        id: 'cookies-csrf',
        title: 'Cookie flags and CSRF',
        body: [
          'Cookie attributes shrink blast radius: **`HttpOnly`**, **`Secure`**, **`SameSite`**, plus `Path` and `Domain`.',
          '**CSRF** tricks the browser into sending the user’s cookies from another site. Defenses: `SameSite`, CSRF tokens, and verifying `Origin` / `Referer` on state-changing requests.',
        ],
        figure: {
          animation: 'http-csrf-block',
          animate: true,
          imageAlt:
            'Evil page POST blocked by SameSite and CSRF token; same-site app request allowed.',
          caption:
            'The browser sends cookies for you — so the server must know the request was intentional.',
          flush: true,
        },
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'Knowing who someone is still leaves “may they edit *this* order?” Authorization belongs on every path — including streams and retries.',
        ],
      },
    ],
    takeaways: [
      'Browsers enforce origins; curl does not — debug CORS with that difference in mind.',
      'CORS is an opt-in for the page to read a cross-origin response; credentials need an explicit origin.',
      'HttpOnly, Secure, and SameSite cookies reduce XSS and CSRF leverage.',
      'CSRF defenses assume cookies are auto-sent; tokens and Origin checks prove intent.',
    ],
    relatedLabs: [],
  },

  {
    id: 'authorization-every-path',
    slug: 'authorization-every-path',
    trackId: 'B9',
    eyebrow: '',
    title: 'Who may do what: authorization on every path',
    showBlogStamp: true,
    gatedByChallengeId: 'api-14-fans-on-the-metro',
    lede:
      'Login is not permission. Authorization checks the specific resource — this order, this stream — on every door into your API. Miss one door and an IDOR bug lets user A edit user B’s data.',
    sections: [
      {
        id: 'ownership',
        title: 'Authorize the resource, not only the route',
        body: [
          'Checking “is logged in” on `PATCH /orders/{id}` is not enough. You must check **this id belongs to this user**. Skipping that check is an **IDOR**: change `41` to `42` and you edit someone else’s row.',
        ],
        figure: {
          animation: 'http-ownership-gate',
          animate: true,
          imageAlt:
            'User A allowed on PATCH /orders/42; user B stopped with 403 or 404.',
          caption:
            'Same route, different user → different decision. The id is part of the permission check.',
          flush: true,
        },
        callout: {
          kind: 'idea',
          title: '403 vs 404',
          body: [
            'Sometimes you answer `403` (“you may not”). Sometimes `404` (“no such order”) so you do not reveal that the id exists for another tenant.',
            'Pick a policy and apply it consistently.',
          ],
        },
      },
      {
        id: 'every-door',
        title: 'Every door, not just the front one',
        body: [
          'List endpoints must not leak other users’ rows. Idempotency keys should be **scoped per user**. Streams need auth too: `EventSource` cannot set custom headers easily, so teams use cookies or a short-lived stream token — both must still authorize.',
        ],
        figure: {
          animation: 'http-every-door',
          animate: true,
          imageAlt:
            'REST, SSE, and retry paths all pass through one permission check.',
          caption:
            'One policy, every entry point — including live streams and replayed writes.',
          flush: true,
        },
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'You now have the core identity picture: who someone is, how browsers send credentials, and how every path checks what they may do. Put it into practice on the labs shelf — that is where specific scenarios live, not in another overview post.',
        ],
      },
    ],
    takeaways: [
      'Authorization checks the specific resource id — not only “is logged in.”',
      'IDOR bugs are missing ownership checks on paths with ids.',
      'Choose 403 vs 404 deliberately when hiding existence matters.',
      'Apply the same checks to lists, streams, and idempotent retries.',
    ],
    relatedLabs: [],
  },
];
