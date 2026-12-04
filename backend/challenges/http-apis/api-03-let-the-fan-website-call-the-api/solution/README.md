# Solution — Open TravelBuddy to the Browser

The starter used `Access-Control-Allow-Origin: *` together with `Allow-Credentials: true`. Browsers reject that; the local frontend needs the **exact** origin.

## Fix

1. Reflect `http://localhost:5173` only (never `*` when credentials are on).
2. Answer **OPTIONS** preflight with ACAO, ACC, Allow-Methods, Allow-Headers.
3. Credentialed requests from the frontend origin include the same ACAO + ACC.
4. Other origins (e.g. `http://localhost:9999`) must not get a permissive ACAO.
5. Every error uses Problem Details (`application/problem+json`) with CORS headers so the browser can read them.

Language notes: `solution/python/README.md`, `solution/go/README.md`.

**Submit** in the editor.
