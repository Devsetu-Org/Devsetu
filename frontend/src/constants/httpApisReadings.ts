/** HTTP & APIs track readings (blogs) interleaved with labs. */

import { PLAY_DOMAINS } from './playCatalog';
import type { K8sReading, K8sTrackItem } from './k8sReadings';
import { HTTP_APIS_READINGS_B5_B12 } from './httpApisReadingsB5B12';

export const HTTP_APIS_LABS_PATH = '/track/software-engineer/http-apis';
export const HTTP_APIS_READINGS_BASE = `${HTTP_APIS_LABS_PATH}/read`;

export function httpApisReadingPath(slug: string): string {
  return `${HTTP_APIS_READINGS_BASE}/${slug}`;
}

export const HTTP_APIS_READINGS: K8sReading[] = [
  {
    id: 'core-http-end-to-end',
    slug: 'core-http-end-to-end',
    trackId: 'B0',
    eyebrow: '',
    title: 'Core HTTP, end to end',
    showBlogStamp: true,
    gatedByChallengeId: 'api-00-say-it-in-http',
    lede:
      'Every app you use is quietly asking other computers for things — a payment confirmation, profile details, the items in a cart. Those are just a few examples from an ecommerce app of how computers talk to each other. Almost all of that asking happens over HTTP from the client to the server. This post walks it end to end: what HTTP is, what actually travels on the wire, what a server is, how curl and a frontend talk to a running one, and how to start a real Python server yourself.',
    sections: [
      {
        id: 'what-http-is',
        title: 'What HTTP is',
        body: [
          '**HTTP** stands for Hypertext Transfer Protocol. It is a shared set of rules so two programs can talk over a network: one asks, the other answers.',
          'You already use it every day. When a browser opens a page, it asks a server for that address, and the server sends the required details or data — or an error. An **API** (Application Programming Interface) is how one program asks another for data or work — using those same HTTP rules. Examples: Amazon or Flipkart asking a backend for cart items, or one service asking another for a payment result. Same HTTP, different callers.',
        ],
        callout: {
          kind: 'idea',
          title: 'Client and server',
          body: [
            'The side that asks is the **client** — a browser, a mobile app, a terminal script, or a process. The side that answers is the **server**.',
            'HTTP does not care which language either side uses. It only defines how the ask and the answer look — so a Python server and a JavaScript frontend can talk without knowing each other’s internals.',
          ],
        },
      },
      {
        id: 'the-message',
        title: 'What actually travels on the wire',
        body: [
          'An HTTP conversation is a pair of messages: a **request** goes out, a **response** comes back. In the classic form (HTTP/1.1) both are plain text you could read with your own eyes.',
          'The request’s first line says **what** you want (the **method**, such as `GET`), **where** (the **path**, such as `/trips`), and which HTTP version you speak. The response’s first line carries the **status** — a three-digit number with a short phrase, such as `200 OK`. Below each first line come **headers** (Content-Type, content size, and similar labels), then one blank line, then the **response body** — and it is optional.',
        ],
        figure: {
          animation: 'http-wire-message',
          animate: true,
          imageAlt:
            'A request is written out line by line: GET /trips HTTP/1.1, a Host header, an Accept header, a blank line. Then the response: HTTP/1.1 200 OK, Content-Type and Content-Length headers, a blank line, and a JSON body. Each line is labeled with its role.',
          caption:
            'An HTTP exchange is two small text messages with the same layout: first line, headers, blank line, body.',
          flush: true,
        },
        subsectionsAfter: [
          {
            id: 'method',
            title: 'The method',
            body: [
              'The **method** is the verb on the first line of the request. It states intent: `GET` reads, `POST` creates or submits, `PUT` / `PATCH` change something that already exists, and `DELETE` removes it.',
              'The client only proposes that intent. The server decides what each method actually does on a given path — for example, `GET /cart` might return the items in a cart, while `POST /cart/items` adds one.',
            ],
          },
          {
            id: 'headers',
            title: 'Headers',
            body: [
              '**Headers** are short labels about the message, listed under the first line. Common ones include `Host` (which site is being asked), `Content-Type` (how to read the body — for example JSON), and `Content-Length` (how many bytes of body follow).',
              'Both the request and the response can carry headers. They are not the main data; they describe the message so the other side knows how to handle it.',
            ],
          },
          {
            id: 'each-request-alone',
            title: 'Each request stands on its own',
            body: [
              'HTTP is **stateless**: the server does not remember your previous request by default. The next ask is a fresh conversation.',
              'Anything the server needs to know — who you are, which cart you mean, what you asked before — has to travel again in this request, usually in a header (or sometimes in the path or body).',
            ],
          },
        ],
        after: [
          'Newer versions (HTTP/2 and HTTP/3) pack these messages into binary frames for speed, but the meaning is identical: method, path, headers, body, status. Learn the text form and you can read all of them.',
          'The status is the first thing a careful reader checks. Its first digit tells you the family before you read anything else:',
        ],
        tableAfter: {
          headers: ['Status family', 'Plain meaning', 'You will often see'],
          rows: [
            ['**2xx**', 'It worked', '`200 OK`, `201 Created`, `204 No Content`'],
            ['**3xx**', 'Look somewhere else', '`301 Moved Permanently`, `304 Not Modified`'],
            ['**4xx**', 'The request was wrong', '`400 Bad Request`, `404 Not Found`, `405 Method Not Allowed`'],
            ['**5xx**', 'The server broke', '`500 Internal Server Error`, `503 Service Unavailable`'],
          ],
        },
      },
      {
        id: 'what-a-server-is',
        title: 'What an HTTP server looks like',
        body: [
          'An HTTP server is not a special machine. In plain terms it is hardly more than a **bunch of files** on a computer that run a program. That program does one unusual thing: instead of finishing and exiting, it **stays running and waits** for requests.',
          'To wait, it claims a **port** on the machine. A machine has one network address but thousands of numbered ports — think of the address as a building and the port as an apartment number. A request for port `8000` is delivered to whichever program claimed `8000`. Browsers, mobile apps, and other services all knock on that same door.',
          'Once a request arrives, the server runs the same short loop every time:',
        ],
        flows: [
          {
            title: 'The server loop',
            layout: 'timeline',
            steps: [
              'Claim port 8000',
              'Wait for a connection',
              'Read the request',
              'Match method + path to a handler',
              'Write the response',
              'Back to waiting',
            ],
          },
        ],
        figure: {
          animation: 'http-server-listen',
          animate: true,
          imageAlt:
            'Three callers sit on top — a browser, a phone app, and another service — each sending a request downward into port 8000 on your machine. Inside, the server loop lights up step by step: accept, read request, run handler, send response.',
          caption:
            'Callers knock from above; one listening port; the same loop answers each request and goes back to waiting.',
          flush: true,
        },
        after: [
          'The step “match method + path to a handler” is called **routing**. `GET /trips` and `POST /trips` can reach two different handlers, and a path the server has no handler for gets `404 Not Found`. That is still an answer — the server was home, it just had nothing at that address.',
          'Before you write a server yourself, talk to one that is **already listening**. That is how you get confidence the conversation is real — you send a request, you see the response.',
        ],
      },
      {
        id: 'curl',
        title: 'Asking a running server with curl',
        body: [
          'If something is already listening on a port (a lab server, a local process, a teammate’s demo), you need a **client**. A browser works for simple `GET`s, but developers reach for **curl**: a command-line tool that sends one HTTP request and prints the answer. It is installed on almost every machine.',
          'You do not need to have written the server yet. Point curl at whatever is up, and you will see the same request/response shape from earlier — proof that the communication really works this way.',
        ],
        subsections: [
          {
            id: 'curl-basics',
            title: 'Three ways to ask',
            body: [
              'In a terminal, if a server is listening on port `8000`, try:',
            ],
            code: {
              language: 'bash',
              code: `# GET /health — prints only the response body
curl http://localhost:8000/health

# -v (verbose) also prints the request and response lines and headers
curl -v http://localhost:8000/health

# -X picks the method, -H adds a header, -d sends a body
# (works when that server has a POST /trips route)
curl -X POST http://localhost:8000/trips \\
  -H "Content-Type: application/json" \\
  -d '{"city": "Pune"}'`,
            },
          },
          {
            id: 'curl-verbose',
            title: 'Reading the verbose output',
            body: [
              'With `-v`, lines starting with `>` are what curl sent; lines starting with `<` are what the server sent back. It is the exact message layout from earlier — first line, headers, blank line, body — just on your screen:',
            ],
            code: {
              language: 'text',
              code: `> GET /health HTTP/1.1
> Host: localhost:8000
> User-Agent: curl/8.7.1
> Accept: */*
>
< HTTP/1.1 200 OK
< content-type: application/json
< content-length: 15
<
{"status":"ok"}`,
            },
          },
        ],
        after: [
          'Many servers write header names in lowercase (`content-type`) while curl wrote `Host` with a capital. Both are fine — header **names** are case-insensitive. Paths are not: `/health` and `/Health` are different addresses.',
          'curl has many more flags than the three above. For the full list of options and examples, see the official [curl documentation](https://curl.se/docs/) — useful when you need uploads, auth headers, cookies, redirects, and similar.',
        ],
        callout: {
          kind: 'warn',
          title: '“Connection refused” is not a 404',
          body: [
            '`curl: (7) Failed to connect … Connection refused` means nothing is listening on that port — the server is not running, or it is on a different port. `404 Not Found` means the server is running and answered, but has no handler for that path.',
            'They need opposite fixes. For refused, start (or find) the process; for 404, check the method and path.',
          ],
        },
      },
      {
        id: 'frontend-does-the-same',
        title: 'Your frontend sends the same request',
        body: [
          'curl is not a developer-only shortcut. It sends exactly what any other client sends. When a web page loads a list of trips, JavaScript in the browser makes the same `GET` to the same backend, reads the same status, and parses the same JSON — then draws it on screen instead of printing it.',
        ],
        codes: [
          {
            language: 'javascript',
            filename: 'trips-page.js',
            code: `// runs in the browser when the Trips page loads
const res = await fetch("http://localhost:8000/trips");

// the same checks you make with curl: status first, then body
if (!res.ok) throw new Error(\`HTTP \${res.status}\`);
const trips = await res.json();`,
          },
        ],
        figure: {
          animation: 'http-same-call',
          animate: true,
          imageAlt:
            'A terminal running curl and a browser frontend running fetch both send GET /trips to a backend on port 8000. The same 200 JSON response travels back to each: curl prints the raw JSON, the frontend renders it as a list.',
          caption:
            'The backend cannot tell curl from a frontend. Same request, same response — only what happens to the answer differs.',
          flush: true,
        },
        after: [
          'Mobile apps and other services do the same thing in their own languages. You can watch a web app do it live: open the browser’s developer tools, switch to the **Network** tab, and every request the page makes appears with its method, path, status, and headers.',
          'So far you have been the **client**. Next you will start a **server** yourself — the other half of the same conversation.',
        ],
      },
      {
        id: 'uvicorn',
        title: 'Starting a real one: Python and Uvicorn',
        body: [
          'You have already asked a running server with curl — and seen that a frontend sends the same kind of request. Now start one yourself. We will use **Python** with a common pairing: **Uvicorn** to run the server, and **FastAPI** to build the app.',
        ],
        subsections: [
          {
            id: 'uvicorn-role',
            title: 'Uvicorn — the server process',
            body: [
              'Uvicorn is a ready-made **server process**. It already knows the HTTP side of the job: claim a port, wait for connections, read and write bytes on the wire, and hand each request to your app. You do not reinvent that — you **run** Uvicorn and it hosts whatever app you give it.',
            ],
          },
          {
            id: 'fastapi-role',
            title: 'FastAPI — the application',
            body: [
              'FastAPI is the **application framework**. You create `app = FastAPI()` and hang **routes, handlers, and business logic** on that object. That `app` is what people usually mean by “the backend application.” FastAPI already supports routing and request/response helpers; **you** fill in what each path should do — cart items, payments, `/health`, and the rest. Two of those helpers matter as soon as a handler reads JSON or chooses a status: the **Request** object (the incoming message) and **JSONResponse** (the answer you send back).',
              'They are a pair, not the same thing: FastAPI **builds** the app; Uvicorn **runs** it. Uvicorn handles the conversation on the network; your FastAPI code handles the meaning.',
            ],
          },
          {
            id: 'smallest-server',
            title: 'The smallest useful server',
            body: [
              'Create the FastAPI `app`, add one route, then hand that `app` to Uvicorn so it can listen. In another terminal, the same curl commands from earlier should work against **your** process:',
            ],
            code: {
              language: 'python',
              filename: 'main.py',
              code: `from fastapi import FastAPI
import uvicorn

app = FastAPI()

# GET /health -> 200 with a small JSON body
@app.get("/health")
def health():
    return {"status": "ok"}

if __name__ == "__main__":
    # Uvicorn claims port 8000 and serves this app until stopped
    uvicorn.run(app, host="0.0.0.0", port=8000)`,
            },
          },
        ],
        figure: {
          animation: 'http-uvicorn-run',
          animate: true,
          imageAlt:
            'A terminal runs python main.py and Uvicorn prints that it is running on port 8000, then logs a GET /health 200 line. Beside it, four steps light up in order: claim the port, wait forever, bytes in become a request, return value becomes bytes out.',
          caption:
            'Uvicorn claims the port and keeps the process alive; FastAPI’s handlers decide what each path returns.',
          flush: true,
        },
        subsectionsAfter: [
          {
            id: 'what-run-does',
            title: 'What uvicorn.run does on your machine',
            body: [
              'That last line is where your script becomes a listening server. When you run `python main.py`, `uvicorn.run(app, …)` does roughly this:',
            ],
          },
          {
            id: 'claim-port',
            title: 'Claims the port',
            body: [
              'It asks the operating system for port `8000`. `host="0.0.0.0"` means “accept connections on every network interface”; `127.0.0.1` would mean “only from this same machine.” If another program already holds 8000, startup fails with “address already in use.”',
            ],
          },
          {
            id: 'blocks-forever',
            title: 'Blocks forever',
            body: [
              'The Python process does not exit — your terminal never returns to a prompt. That waiting *is* the server. Use a **second** terminal for curl.',
            ],
          },
          {
            id: 'bytes-to-app',
            title: 'Turns bytes into a request',
            body: [
              'For every connection, Uvicorn reads the incoming text, parses the method, path, headers, and body, then calls your FastAPI `app`. FastAPI wraps that parsed message in a **Request** object. Put `request: Request` on the handler and FastAPI passes this call’s message in — method, path, headers, and body, as one Python object.',
              'The body is still text at that point: a JSON string such as `{"item": "notebook"}`. In FastAPI, `await request.json()` reads the raw HTTP request body asynchronously and parses it from a JSON string into a native Python object — usually a dict, so `order["item"]` is `"notebook"`. `await` is there because those bytes may still be arriving; the handler pauses until the object is ready, then continues. It is the same idea as the browser’s `await res.json()`, but on the request the client sent. If the text is not valid JSON, `request.json()` raises instead of handing you a dict.',
            ],
          },
          {
            id: 'return-to-bytes',
            title: 'Turns your return value into bytes',
            body: [
              'The dict `{"status": "ok"}` from your handler becomes a `200 OK` response with a `content-type: application/json` header and a JSON body, written back on the same connection. Each request is logged as one line. A plain `return` is that shortcut: FastAPI assumes status 200 and turns the dict back into a JSON string for you.',
              'When the status should not be 200 — created, bad JSON, not found — return a **JSONResponse**. That is the response object you build on purpose: a Python object for the body, a `status_code`, and `headers` when the client needs more than the status (for example `Location` after a create). FastAPI serializes the object to a JSON string, sets `Content-Type: application/json`, and Uvicorn writes the bytes. `JSONResponse({"id": 7, "item": "notebook"}, status_code=201)` is `201 Created` with that JSON body. A plain dict cannot name the status; `JSONResponse` can.',
            ],
          },
          {
            id: 'request-and-json-response',
            title: 'Request in, JSONResponse out',
            body: [
              'A handler that creates an order needs both. Add the route on the same `app` from `main.py`. `request: Request` asks for this call’s message. `async def` is required because the next line uses `await`. `order["item"]` works only after `request.json()` has turned the JSON string into a dict. `status_code=201` is the status line — the same dict, returned plain, would have gone out as `200`.',
            ],
            code: {
              language: 'python',
              filename: 'create_order.py',
              code: `from fastapi import Request
from fastapi.responses import JSONResponse

@app.post("/orders")
async def create_order(request: Request):
    # JSON string on the wire -> a Python dict
    order = await request.json()
    # dict back to JSON, with the status you choose
    return JSONResponse({"id": 7, "item": order["item"]}, status_code=201)`,
            },
          },
          {
            id: 'ctrl-c',
            title: 'Releases the port on Ctrl+C',
            body: [
              'Stop the process and port 8000 is free again — anyone who calls it now gets “connection refused.”',
            ],
          },
        ],
        after: [
          'Python is only our example. Even within Python you could use Flask with Gunicorn, Django, or the tiny `http.server` module in the standard library. And every mainstream language has its own server + framework pairing. The names change; the job never does — a process that listens, and an app that decides what each request means.',
          'When a frontend feature misbehaves later, first hit the **same backend route with curl**. If curl already returns the wrong answer, the mistake is in the backend. If curl looks right but the UI is wrong, the mistake is in the frontend — how it calls the API or how it draws the result.',
        ],
        tableAfter: {
          headers: ['Language', 'Common ways to run an HTTP server'],
          rows: [
            ['**Python**', 'FastAPI + Uvicorn, Flask + Gunicorn, Django, `http.server`'],
            ['**JavaScript / TypeScript**', 'Node’s built-in `http`, Express, Fastify'],
            ['**Go**', '`net/http` in the standard library'],
            ['**Java**', 'Spring Boot (runs an embedded Tomcat), Javalin'],
            ['**Rust**', 'axum, actix-web'],
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'You now have the whole pipe: a request and a response, a server that listens, clients (curl and a frontend) that ask, and a way to start a real Python server yourself. Next we step back and look at how people have designed APIs *on top of* this pipe over time — and where REST came from.',
        ],
      },
    ],
    takeaways: [
      'HTTP is a request/response agreement: method, path, headers, blank line, body — answered with a status, headers, and a body.',
      'An HTTP server is an ordinary program that claims a port and loops forever: read a request, route it, write a response.',
      'Talk to a running server with curl first — then start your own; curl and a frontend send the same requests.',
      'Uvicorn listens and FastAPI decides the answer: `await request.json()` turns the request body into a Python object, and `JSONResponse` sends a Python object back as JSON with the status you choose.',
    ],
    relatedLabs: [
      {
        challengeId: 'api-00-say-it-in-http',
        label: 'Talk to a server by hand',
      },
      {
        challengeId: 'api-f1-is-anyone-listening',
        label: 'Keep a server listening',
      },
    ],
  },

  {
    id: 'how-apis-got-here',
    slug: 'how-apis-got-here',
    trackId: 'B1',
    eyebrow: '',
    title: 'APIs on top of HTTP: the styles and how they evolved',
    showBlogStamp: true,
    gatedByChallengeId: 'api-00-say-it-in-http',
    lede:
      'HTTP tells two programs how to exchange a message. It does not tell you what your API should look like — which URLs exist, what goes in the body, how errors are reported. Teams answered that question differently over the years, and each answer is now an API style you will hear about at work. This post walks through them in the order they appeared, and the problem each one was solving.',
    sections: [
      {
        id: 'pipe-and-design',
        title: 'HTTP is the pipe. An API is what you build on it',
        body: [
          'In the last post, HTTP gave you a fixed shape: a method, a path, headers, a body, and a status. That shape is the same for every website and every API in the world. It is the **pipe**.',
          'An **API** — application programming interface — is the set of things your server agrees to answer: which requests it accepts, what they mean, and what comes back. The pipe does not decide any of that. Should a trip live at `/trips/42`, or should every call go to one `/api` address with an action name inside? Should the body be JSON or XML? Should errors use the status code, or always return `200` with an error inside? Those choices, made consistently, are an **API style** (people also say API architecture).',
        ],
        figure: {
          animation: 'http-style-layers',
          animate: true,
          imageAlt:
            'A stack of layers. At the bottom the network, then HTTP with method, path, headers, status and body, fixed by the standard. Above it an API style layer whose label cycles through SOAP, REST, GraphQL and gRPC, chosen by your team. At the top, your app.',
          caption:
            'The HTTP layer stays the same. The API style layer above it is a choice — and it can change while HTTP stays put.',
          flush: true,
        },
        callout: {
          kind: 'idea',
          title: 'A style is a set of agreements',
          body: [
            'An API style is an agreement about how to use the pipe: what URLs mean, what bodies look like, how success and failure are reported.',
            'Some styles are only conventions that teams choose to follow. Others ship tools — schemas and compilers — that reject anything that breaks the agreement. Keep that difference in mind as you read on.',
          ],
        },
      },
      {
        id: 'same-job',
        title: 'One job, four styles',
        body: [
          'The quickest way to see the difference is to give every style the same job: **fetch trip 42 and its stops**. The data is the same in every case. What changes is how the request is shaped, how many requests it takes, and what comes back.',
        ],
        figure: {
          animation: 'http-same-job-styles',
          animate: true,
          imageAlt:
            'Four cards for the same job, fetch trip 42 and its stops. SOAP posts an XML envelope to one service address. REST makes GET requests to /trips/42 and /trips/42/stops. GraphQL posts one query naming exactly the fields it wants to /graphql. gRPC calls TripService.GetTrip with a typed message over HTTP/2. A spotlight moves across the cards.',
          caption:
            'Same data, four shapes on the wire. Each style trades something — readability, number of calls, flexibility, speed.',
          flush: true,
        },
        after: [
          'None of these is “the right one.” Each was invented because the one before it hurt in a particular situation. The rest of this post follows that story in order.',
        ],
      },
      {
        id: 'timeline',
        title: 'How we got here: every style answered a pain',
        body: [
          'You do not need to memorize dates. Remember the pattern: a new kind of app showed up, the current style hurt, and someone designed a style that fit — usually still running over HTTP.',
        ],
        figure: {
          animation: 'http-era-timeline',
          animate: true,
          imageAlt:
            'A timeline that fills from left to right. Late 1990s: servers need to call each other, answered by RPC and SOAP. 2000s: SOAP is heavy, answered by REST with JSON. 2011: the server cannot speak first, answered by WebSockets. 2015: phones make too many calls, answered by GraphQL. 2015: hundreds of services need speed, answered by gRPC. Today: no single style fits every job, so products mix them.',
          caption:
            'Each step on the timeline is a pain followed by the style invented to fix it.',
          flush: true,
        },
      },
      {
        id: 'rpc-and-soap',
        title: 'First: calling a function on another computer',
        body: [
          'By the late 1990s the web was not just for people reading pages. Companies needed their servers to talk to each other — a bank system asking a payments system to transfer money, for example. The natural idea was **RPC**, remote procedure call: make calling another computer feel like calling a function in your own code.',
          '**SOAP** became the enterprise version of that idea. Every call is an XML document (an “envelope”) posted to one service address, and a formal contract file called WSDL describes every operation and field. It worked, and it is still running inside many banks, telecoms, and government systems. But it treated HTTP as a plain delivery truck: almost every call was a `POST`, the status was usually `200` even when something failed (the error hid inside the XML), and HTTP features like caching went unused. The messages were also heavy to write and read.',
        ],
      },
      {
        id: 'rest',
        title: 'REST: use HTTP the way it was built',
        body: [
          'In 2000, Roy Fielding — one of the people who wrote the HTTP standard — described **REST** in his PhD dissertation. The move was not to invent a new pipe. SOAP had treated HTTP as a delivery truck for XML envelopes. REST said the opposite: **lean on the behaviors HTTP already has**, name the ones that work well, and use them on purpose.',
        ],
        callout: {
          kind: 'idea',
          title: 'REST embraces HTTP — it does not replace it',
          body: [
            'REST is an architectural style that **calls out habits already present in HTTP** and says: these are the good ways to do it.',
            '**HTTP methods** as the verbs (`GET` reads, `POST` creates, `DELETE` removes). **URLs** as the addresses of resources (`/trips/42`). **Status codes** as the plain answer (`200`, `404`, `500`). Caching and headers when they help.',
            'Nothing new is invented on the wire. The reliability comes from using the pipe the same way everyone else already understands — the norms you met in the last post, used on purpose.',
          ],
        },
        after: [
          'So a trip is a resource at `/trips/42`; `GET` reads it, `DELETE` removes it; `404` means it is not there. Through the 2000s, as web apps and public APIs took off, teams adopted that habit and swapped heavy XML for lightweight **JSON**. It became — and still is — the default style for public APIs.',
          'One thing surprises most people: REST is **advice, not software**. There is no REST package to install and nothing that rejects your code for “breaking REST.” You use an ordinary web framework, and your team decides how strictly to follow the habits. Most real APIs are pragmatic, or “REST-ish”: they keep the habits that pay off and skip the rest. The reason to follow them anyway: caches, load balancers, gateways, and the next developer already speak methods and status codes — invent your own conventions and every one of them has to be learned.',
        ],
        tableAfter: {
          headers: ['REST habit', 'How teams treat it', 'Why'],
          rows: [
            ['Each request stands alone (stateless)', 'Followed strictly', 'Any server behind a load balancer can answer any request'],
            ['Things have URLs; HTTP methods are the actions', 'Mostly followed', 'New developers can guess how the API works'],
            ['Status codes mean what they say', 'Mostly followed', 'Clients, gateways, and monitoring react without reading the body'],
            ['Cache headers', 'Used on busy public reads', 'Not worth it when every answer is private'],
            ['Links to next actions in every response (HATEOAS)', 'Rarely followed', 'More work than most frontends need'],
          ],
        },
      },
      {
        id: 'realtime',
        title: 'When the server needs to speak first',
        body: [
          'HTTP has a built-in rule: the client asks, then the server answers. The server can never start the conversation. That is a problem for chat, live scores, multiplayer games, and stock tickers, where the news is on the server and the client does not know when to ask. Early workarounds had the client ask “anything new?” every few seconds (polling), which is slow and wasteful.',
          '**WebSockets** (standardized in 2011) fix this with a trick. The connection starts as a normal HTTP request asking to **upgrade**. If the server agrees, both sides stop speaking HTTP and keep the connection open as a two-way pipe — either side can send a message at any moment:',
        ],
        code: {
          language: 'text',
          code: `# client asks to switch protocols
GET /live HTTP/1.1
Host: chat.example.com
Upgrade: websocket
Connection: Upgrade

# server agrees — from here on, it is no longer HTTP
HTTP/1.1 101 Switching Protocols
Upgrade: websocket
Connection: Upgrade`,
        },
        after: [
          'This deliberately breaks HTTP’s “each request stands alone” habit: the connection and its state live on for minutes or hours.',
          'A lighter cousin, **Server-Sent Events (SSE)**, stays inside plain HTTP: the server keeps one response open and streams events down it, one way only. That is exactly what AI chat apps use to show an answer word by word as it is generated.',
        ],
      },
      {
        id: 'graphql-and-grpc',
        title: 'Phones and microservices push back',
        body: [
          'Around 2015 two new pressures arrived at the same time, and they produced two very different styles.',
        ],
        subsections: [
          {
            id: 'graphql',
            title: 'GraphQL: one request, exactly the fields you need',
            body: [
              'Smartphones exposed a weakness in REST. One mobile screen might need a trip, its stops, the weather for each stop, and the user’s profile — four or five REST calls over a slow network (**under-fetching**). And each call returns every field the server has, even the ones the screen never shows (**over-fetching**).',
              'Facebook open-sourced **GraphQL** in 2015 to fix this. There is usually just one endpoint, `POST /graphql`. The client sends a query that names exactly the fields it wants, nested however it likes, and gets back exactly that shape in one response. Unlike REST, GraphQL is enforced by software: the server publishes a **schema** of every type and field, and the GraphQL engine rejects any query that does not match it. One quirk to know: GraphQL usually answers `200` even when part of the query failed — the errors come back in an `errors` list inside the body.',
            ],
          },
          {
            id: 'grpc',
            title: 'gRPC: fast, typed calls between services',
            body: [
              'Meanwhile, companies were splitting large applications into hundreds of small services that call each other constantly. For that traffic, JSON text is slow to produce and parse, and nothing guarantees the two sides agree on the fields. Google released **gRPC** in 2015: back to the RPC idea of calling a function, but modernized. You describe the service and its messages in a `.proto` file, and a compiler generates real client and server code in each language:',
            ],
            code: {
              language: 'proto',
              filename: 'trips.proto',
              code: `// the contract: one service, one call, typed messages
service TripService {
  rpc GetTrip (GetTripRequest) returns (Trip);
}

message GetTripRequest { int64 id = 1; }
message Trip { int64 id = 1; string city = 2; }`,
            },
          },
        ],
        after: [
          'gRPC runs only over HTTP/2 and sends compact binary messages instead of readable JSON. If the client and server disagree on a field type, the code will not even compile. The trade-off is that browsers cannot call gRPC directly, so it mostly lives inside a company’s own network, between services.',
        ],
      },
      {
        id: 'mix',
        title: 'Real systems mix them',
        body: [
          'The styles did not replace each other. Each one won the place where its trade-off fits best, and a single product often uses several at once: REST for partners who integrate with you, GraphQL for your own mobile app, a WebSocket for live notifications, and gRPC between the services behind the scenes.',
        ],
        figure: {
          animation: 'http-mixed-system',
          animate: true,
          imageAlt:
            'Partner apps call the backend over REST, a mobile app over GraphQL, and the backend pushes live updates to a browser over a WebSocket. Inside the backend, the trips, payments and notification services call each other over gRPC.',
          caption:
            'One product, four styles — each used where its trade-off fits.',
          flush: true,
        },
        after: ['Here is the whole map in one table:'],
        tableAfter: {
          headers: ['Style', 'How it uses HTTP', 'What enforces the shape', 'Reach for it when'],
          rows: [
            ['**SOAP**', 'XML envelopes `POST`ed to one address', 'WSDL contract', 'Integrating with legacy enterprise systems'],
            ['**REST**', 'Many URLs, methods, and status codes', 'Nothing — team conventions', 'Public APIs and everyday app backends'],
            ['**GraphQL**', 'One `POST /graphql` endpoint', 'Schema + query engine', 'Screens that need nested data in one trip'],
            ['**gRPC**', 'HTTP/2 with binary messages', '`.proto` file + generated code', 'Fast calls between internal services'],
            ['**WebSockets**', 'HTTP upgrade, then a live two-way pipe', 'WebSocket protocol framing', 'Chat, live scores, games'],
          ],
        },
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'This track follows the REST path, because it is what most backends and public APIs you will build actually use. Next we design one properly: name the things with URLs, pick the right method for each action, choose honest status codes, and write the agreement down (OpenAPI) before both sides code.',
        ],
      },
    ],
    takeaways: [
      'HTTP fixes the shape of a message; an API style decides what your requests and responses mean on top of it.',
      'REST does not invent a new pipe — it embraces HTTP methods, resource URLs, and status codes as the good ways to use that pipe.',
      'Each style answered a pain: SOAP for server-to-server calls, REST for lighter web APIs, WebSockets for live push, GraphQL for chatty mobile screens, gRPC for fast internal calls.',
      'REST is advice teams choose to follow — not software that enforces it. GraphQL, gRPC, and SOAP come with schemas or compilers that do.',
      'Real products mix styles, using each where its trade-off fits.',
    ],
    relatedLabs: [
      {
        challengeId: 'api-00-say-it-in-http',
        label: 'Talk to a server by hand',
      },
    ],
  },

  {
    id: 'resources-verbs-and-contracts',
    slug: 'resources-verbs-and-contracts',
    trackId: 'B2',
    eyebrow: '',
    title: 'Designing a REST API: resources, methods, and contracts',
    showBlogStamp: true,
    gatedByChallengeId: 'api-f1-is-anyone-listening',
    lede:
      'REST, as you saw last post, is mostly norms on top of HTTP you already know: methods, URLs, status codes. This post puts those norms to work — turn product things into paths, put the action in the method, send a status the client can trust — then write the agreement down so frontend and backend do not invent two dialects. Early examples use trips; the OpenAPI walkthrough uses a different product so the lab surface stays yours to design.',
    sections: [
      {
        id: 'things-as-urls',
        title: 'Things become URLs',
        body: [
          'A **resource** is something you can name in the product: a trip, a stop, a user profile. In a REST-style API that name becomes a **URL**. Prefer **nouns** that name the thing (`/trips`) over verbs that name the action (`/getTrips` or `/createTrip`). The HTTP method already carries the action — that is the habit REST embraces.',
          'A **collection** is the list (`/trips`). One **item** has an id in the path (`/trips/42`). Nested paths are fine when ownership is clear (`/trips/42/stops`), but stop when the URL becomes a sentence. Deep trees are hard to cache, hard to document, and hard to change later.',
        ],
        figure: {
          animation: 'http-resource-tree',
          animate: true,
          imageAlt:
            'Product nouns — trips, stops, profiles — fold into a URL tree: /trips, /trips/42, /trips/42/stops, /profiles/me.',
          caption:
            'Start from the nouns in the product. Each noun becomes a path; ids pick one item; nesting only when ownership is clear.',
          flush: true,
        },
        callout: {
          kind: 'tip',
          title: 'Name the thing, not the screen',
          body: [
            'URLs should survive a redesign of the UI. `/trips/42` still makes sense if the “itinerary” page is renamed; `/itineraryPageData` does not.',
            'If two screens need the same trip, they should both hit the same resource URL — not two private endpoints that return slightly different JSON.',
          ],
        },
      },
      {
        id: 'where-data-goes',
        title: 'Where the data goes',
        body: [
          'One request has three places that can carry information. Mixing them up is a common source of confusing APIs — the same three bands you already saw on the wire, each with a job.',
        ],
        figure: {
          animation: 'http-where-data-goes',
          animate: true,
          imageAlt:
            'One request broken into three bands: path /trips/42, query ?notify=true, body JSON with a note field — each band labeled with its job.',
          caption:
            'Path picks the thing. Query shapes the result. Body carries the change.',
          flush: true,
        },
        subsectionsAfter: [
          {
            id: 'path',
            title: 'Path',
            body: [
              'Identifies *which* resource (`/trips/42`). Changing the path means a different thing.',
            ],
          },
          {
            id: 'query',
            title: 'Query string',
            body: [
              'Filters, sorts, and shapes a result without naming a new resource (`/trips?status=open&limit=20`). Same resource, different view.',
            ],
          },
          {
            id: 'body',
            title: 'Body',
            body: [
              'The payload you are creating or changing (`POST` / `PUT` / `PATCH`). Reads (`GET`) usually have no body.',
              'In the FastAPI app from the first post, that payload arrives on a **Request**. `await request.json()` reads the raw HTTP request body asynchronously and parses it from a JSON string into a native Python object — a dict your handler can read. Parsing is not the same as checking the fields: a dict can still be missing a required field, or send a number where you expected text.',
            ],
          },
        ],
      },
      {
        id: 'methods',
        title: 'Methods are the verbs',
        body: [
          'The same URL can mean different jobs depending on the method. That is the heart of the REST habit: **resource in the path, action in the method** — the verbs HTTP already defines, used on purpose.',
        ],
        figure: {
          animation: 'http-method-grid',
          animate: true,
          imageAlt:
            'Five cells light up in turn against /trips and /trips/42: GET list, POST create, GET one, PATCH update, DELETE remove. A legend marks GET as safe.',
          caption:
            'Same paths; the method selects the job. Safe methods never change stored data.',
          flush: true,
        },
        after: [
          '**Safe** means “this request does not change server state.” **Idempotent** means “sending it twice ends in the same state as sending it once.” You will lean on both when clients retry over flaky networks — for now, learn which methods claim which property.',
        ],
        tableAfter: {
          headers: ['Method', 'Usual job', 'Safe?', 'Idempotent?'],
          rows: [
            ['**GET**', 'Read a resource or list', 'Yes — no change', 'Yes'],
            ['**POST**', 'Create (or trigger a process)', 'No', 'No — a second POST may create again'],
            ['**PUT**', 'Replace the whole resource', 'No', 'Yes — same body → same end state'],
            ['**PATCH**', 'Change some fields', 'No', 'Often yes if you *set* fields; not if you *add* or toggle'],
            ['**DELETE**', 'Remove the resource', 'No', 'Yes — deleting twice should still end with “gone”'],
          ],
        },
      },
      {
        id: 'status-codes',
        title: 'Status codes the client can trust',
        body: [
          'The status line is the short signal every client reads first — the same family table you saw when you first met HTTP. Pick it on purpose. Do not return `200` for every outcome and bury the truth in the body. That is the REST norm: status codes mean what they say.',
          'In FastAPI, `return {"id": 7}` is always `200` with a JSON body. To pair JSON with another status, return a **JSONResponse**: the Python object to send, and the `status_code`. FastAPI turns that object back into a JSON string and writes the status you passed. That is how a create becomes `201` and a bad body becomes `400`, instead of a cheerful `200` either way.',
        ],
        figure: {
          animation: 'http-status-promise',
          animate: true,
          imageAlt:
            'Left: 200 Saved but store empty — client celebrates, refresh shows nothing. Right: 201 Created with Location /trips/42 and a follow-up GET that returns the row.',
          caption:
            'A 2xx status is a promise that the work happened — status, headers, and stored data must agree.',
          flush: true,
        },
        callout: {
          kind: 'warn',
          title: 'Success means it really happened',
          body: [
            'If you return `2xx`, the client is entitled to believe the change landed. Prefer a non-2xx with a clear error body when it did not.',
            'After a create, prove it with a follow-up `GET` on the `Location` URL — not only by trusting the create response.',
          ],
        },
        after: [
          'Keep **one JSON shape** for the same resource whether it arrives in a list or as a single item. If the list wraps rows (`{ "items": [ … ] }`), leave room in that wrapper for paging metadata later — do not invent a second field layout for “the same trip.”',
        ],
        tableAfter: {
          headers: ['When', 'Status', 'Often also'],
          rows: [
            ['Read or update succeeded, body returned', '`200 OK`', 'JSON body'],
            ['Create succeeded', '`201 Created`', '`Location` header pointing at the new URL'],
            ['Succeeded, nothing useful to return', '`204 No Content`', 'Empty body'],
            ['No resource at that path', '`404 Not Found`', 'Error body'],
            ['Fields failed validation', '`422 Unprocessable Content`', 'Error body with field detail'],
            ['Method not allowed on that path', '`405 Method Not Allowed`', '`Allow` header listing valid methods'],
            ['Body media type not accepted', '`415 Unsupported Media Type`', 'Before you mutate anything'],
          ],
        },
      },
      {
        id: 'why-contract',
        title: 'Write the deal down',
        body: [
          'A clear URL map and honest status codes are still only half the story. An **API contract** is the shared list of paths, methods, bodies, success answers, and errors both sides will honor. Without one, each team fills gaps with guesses — and you get two APIs that almost match.',
          '**Contract-first** means: write (or update) that list, agree on it, then implement. **Code-first** means: build handlers and hope the other side discovers the shape. Both exist in industry; contract-first hurts less when more than one team touches the surface.',
        ],
        figure: {
          animation: 'http-contract-drift',
          animate: true,
          imageAlt:
            'Left: frontend expects { id, title } while backend returns { ticketId, subject } — mismatch highlighted. Right: both sides read the same OpenAPI file and stay aligned.',
          caption:
            'Guessing produces dialects. One shared document keeps both sides building the same API.',
          flush: true,
        },
      },
      {
        id: 'openapi-anatomy',
        title: 'From a product brief to an OpenAPI file',
        body: [
          '**OpenAPI** is a common machine-readable format for that agreement (YAML or JSON). Before you memorize keywords, practice the move you will use in the lab: take a short product brief, decide what the API must promise, then write that promise as YAML — **info** → **paths** → each **method** → **parameters** / **requestBody** → **responses** (with the JSON shapes written right there under the operation).',
          'For the full keyword list and examples beyond this post, see the [OpenAPI Specification](https://spec.openapis.org/oas/latest.html) and the [Learn OpenAPI](https://learn.openapis.org/) guide. You can also draft and validate a file in the browser with [Swagger Editor](https://editor.swagger.io/) — paste YAML, see errors live, and preview the docs. The editor helps you write the contract; it does not invent the product paths and fields for you.',
          'The walkthrough below uses a **different** product from TravelBuddy, so trips, stops, and profile stay for you to design in the lab.',
        ],
        subsections: [
          {
            id: 'scenario',
            title: 'Scenario — DeskQueue (helpdesk tickets)',
            body: [
              'We intend to build a tiny office helpdesk API. An agent can **open a ticket** with a title and a severity (`low` | `normal` | `high`). They can **fetch one ticket by id**. They can **add a comment** under an existing ticket.',
              'Creates return **201** with a `Location` header; missing ids return **404**; bad fields return **422**. That paragraph *is* the draft contract in English. OpenAPI is the same deal, written so tools and teammates cannot misread it.',
            ],
          },
          {
            id: 'decompose',
            title: 'Thinking: decompose the brief before YAML',
            body: [
              '1. **Nouns → paths.** Tickets are the main resource → `/tickets` (collection) and `/tickets/{id}` (one item). Comments belong to a ticket → `/tickets/{id}/comments`.',
              '2. **Actions → methods.** Open a ticket → `POST /tickets`. Read one → `GET /tickets/{id}`. Add a comment → `POST /tickets/{id}/comments`. No verb URLs like `/createTicket`.',
              '3. **What the client sends → requestBody schema.** Create needs `title` + `severity`. A comment needs `body`. Mark required fields; keep types honest (string vs boolean). Write those fields under the operation.',
              '4. **What the server returns → response schema.** A stored ticket also has `id` and `status` (for example `open`). Put that shape under the success response — do not pretend create input and stored row are identical if they are not.',
              '5. **Failures → status entries.** Name `201` + `Location`, `200`, `404`, and `422` up front so clients do not invent error shapes later.',
            ],
          },
        ],
        figure: {
          animation: 'http-openapi-anatomy',
          animate: true,
          imageAlt:
            'An OpenAPI document outline with sections lighting up in order: info, paths, an operation, request body, responses.',
          caption:
            'Same spine every time: who the API is → which paths → each method → request body → responses.',
          flush: true,
        },
        after: [
          'Now the same list as YAML. Schemas are **inlined** under each operation so you can see request and response in one place. (OpenAPI also has an optional top-level `components` section for shared named types — useful later when the same shape repeats; you do not need it for this walkthrough or the lab.)',
        ],
        code: {
          language: 'yaml',
          filename: 'deskqueue.openapi.yaml',
          code: `# Which OpenAPI version this file speaks — tools use it to parse the rest.
openapi: 3.0.3

# Who/what this API is (docs title, version for humans and clients).
info:
  title: DeskQueue API
  version: 1.0.0
  description: >
    Office helpdesk — open tickets, fetch one, add comments.
    Written as the contract before handlers exist.

# Every URL the API exposes. Keys are path templates; values are the methods on that path.
paths:
  /tickets:                         # Collection URL — create / list live here (we only create).
    post:                           # HTTP method = the action (open a ticket).
      summary: Open a ticket        # Short human label for docs (/docs, generated clients).
      requestBody:                  # JSON the client must send on create.
        required: true              # Reject calls with no body.
        content:
          application/json:         # Media type we accept (matches Content-Type).
            schema:                 # Shape of that JSON — written here under the operation.
              type: object
              required: [title, severity]   # Must be present; omit → 422.
              properties:
                title: { type: string }
                severity:
                  type: string
                  enum: [low, normal, high] # Closed set of allowed values.
      responses:                    # Statuses this operation may return (success + failure).
        '201':                      # Created — success for a new resource.
          description: Created
          headers:
            Location:               # Where the new ticket lives (client can GET it next).
              schema: { type: string }
              description: URL of the new ticket
          content:
            application/json:
              schema:               # Stored row (has id/status the client did not send).
                type: object
                required: [id, title, severity, status]
                properties:
                  id: { type: integer }       # Assigned by the server.
                  title: { type: string }
                  severity:
                    type: string
                    enum: [low, normal, high]
                  status:
                    type: string
                    enum: [open, closed]
        '422':                      # Validation failed — bad/missing fields.
          description: Invalid fields

  /tickets/{id}:                    # One item — {id} is a path parameter.
    get:
      summary: Fetch one ticket
      parameters:                   # Values taken from the URL (not the body).
        - name: id
          in: path                  # Comes from {id} in the path template.
          required: true
          schema: { type: integer }
      responses:
        '200':                      # OK — body is the resource.
          description: The ticket
          content:
            application/json:
              schema:
                type: object
                required: [id, title, severity, status]
                properties:
                  id: { type: integer }
                  title: { type: string }
                  severity:
                    type: string
                    enum: [low, normal, high]
                  status:
                    type: string
                    enum: [open, closed]
        '404':                      # No ticket with that id.
          description: No ticket with that id

  /tickets/{id}/comments:           # Nested under a ticket — ownership is in the path.
    post:
      summary: Add a comment on a ticket
      parameters:
        - name: id
          in: path
          required: true
          schema: { type: integer }
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [body]
              properties:
                body: { type: string }
      responses:
        '201':
          description: Comment created
          headers:
            Location:
              schema: { type: string }
        '404':
          description: Ticket not found
        '422':
          description: Invalid fields`,
        },
        callout: {
          kind: 'tip',
          title: 'Use the process in the lab — not this YAML',
          body: [
            'DeskQueue is only a worked example. In **Design the API contract** every OpenAPI **key** is already written; you only replace `FILL_ME` **values** (statuses, types, field name, `Location`) for a few trip operations — enough to see how the document works.',
          ],
        },
      },
      {
        id: 'runtime',
        title: 'What the contract does at runtime',
        body: [
          'A file on disk is useful. A file the server **enforces** is better. Many frameworks (including FastAPI) let you declare models that match the schema: bad input never reaches your handler — the framework answers with a validation error first. That check comes after parsing. `await request.json()` only turns the JSON string into a Python object; the model is what rejects a missing or mistyped field before your code runs.',
          'The same description can power interactive docs (often at `/docs`), generate client SDKs, and drive mock servers so frontend work is not blocked on backend finish. One document; several consumers.',
        ],
        figure: {
          animation: 'http-schema-gate',
          animate: true,
          imageAlt:
            'A request hits a schema gate. Valid JSON passes through to the handler. Invalid JSON is stopped with 422 and never mutates the store.',
          caption:
            'Validate before you mutate. The contract is not only documentation — it is a gate.',
          flush: true,
        },
        callout: {
          kind: 'idea',
          title: 'One shape for errors',
          body: [
            'Document error responses the same way you document success. A common choice is Problem Details (`application/problem+json`): fields like `type`, `title`, `status`, `detail`, plus a stable application `code`.',
            'Use that shape for your own domain errors *and* for framework failures (validation, unknown path, wrong method) so clients parse errors once.',
          ],
        },
      },
      {
        id: 'drift',
        title: 'When code and contract disagree',
        body: [
          'Drift is silent until a client breaks. A handler accepts a field the file never named; a status code changes; an error body gains a new shape. The docs still look fine — the wire does not.',
          'The rule: **change the contract first**, agree on the change, then change the code. If implementation hits an ambiguity, fix the document before inventing a private shortcut route. An undocumented path the server accepts is still a public API.',
        ],
      },
      {
        id: 'what-next',
        title: 'What to learn next',
        body: [
          'Next lab: fill a short TravelBuddy OpenAPI YAML template (same thinking as DeskQueue — nouns → paths → methods → bodies → statuses). The following lab plants the full agreed contract for you to implement. Later posts add pressure: lists and edits while data moves, retries and evolution, live updates, and who is allowed to call you.',
        ],
      },
    ],
    takeaways: [
      'REST design starts from product nouns → URLs; the HTTP method carries the action.',
      'Path identifies, query filters, body carries creates and changes; a 2xx status promises the work happened.',
      'An API contract is the shared list of paths, bodies, and responses — write it before both sides guess.',
      'OpenAPI is that list in YAML under paths: method → requestBody → responses; an optional components section can share named types later, but you can inline shapes under each operation.',
    ],
    relatedLabs: [
      {
        challengeId: 'api-f2-read-the-request',
        label: 'Implement the first resources',
      },
      {
        challengeId: 'api-f3-check-ins-and-profile',
        label: 'Grow the resource surface',
      },
    ],
  },

  ...HTTP_APIS_READINGS_B5_B12,
];

/** Old B3 slug still resolves — contracts live inside B2 now. */
const HTTP_APIS_READING_ALIASES: Record<string, string> = {
  'api-contracts-with-openapi': 'resources-verbs-and-contracts',
};

export function getHttpApisReading(slug: string | null | undefined): K8sReading | null {
  if (!slug) return null;
  const resolved = HTTP_APIS_READING_ALIASES[slug] || slug;
  return HTTP_APIS_READINGS.find((r) => r.slug === resolved || r.id === resolved) || null;
}

export function listHttpApisReadings(): K8sReading[] {
  return HTTP_APIS_READINGS;
}

const HTTP_APIS_READINGS_BEFORE_LABS = [
  'core-http-end-to-end',
  'how-apis-got-here',
] as const;

const HTTP_APIS_READINGS_AFTER_CHALLENGE: Record<string, string[]> = {
  'api-f1-is-anyone-listening': ['resources-verbs-and-contracts'],
  'api-f3-check-ins-and-profile': ['data-that-keeps-moving'],
  'api-06-paging-fixtures-that-keep-changing': ['retries-limits-and-evolution'],
  'api-09-overs-is-not-a-number': ['sse-live-updates'],
  'api-14-fans-on-the-metro': [
    'who-is-asking-sessions-tokens',
    'browsers-cookies-cors-csrf',
    'authorization-every-path',
  ],
};

export function listHttpApisTrackItems(): K8sTrackItem[] {
  const panel = PLAY_DOMAINS.find((d) => d.id === 'software-engineer')?.panels.find(
    (p) => p.id === 'http-apis',
  );
  const challengeIds = panel?.challengeIds ?? [];
  const items: K8sTrackItem[] = [];

  for (const readingId of HTTP_APIS_READINGS_BEFORE_LABS) {
    items.push({
      type: 'reading',
      id: `reading:${readingId}`,
      readingId,
    });
  }

  for (const challengeId of challengeIds) {
    items.push({ type: 'challenge', id: `challenge:${challengeId}`, challengeId });
    for (const readingId of HTTP_APIS_READINGS_AFTER_CHALLENGE[challengeId] ?? []) {
      items.push({
        type: 'reading',
        id: `reading:${readingId}`,
        readingId,
      });
    }
  }

  return items;
}
