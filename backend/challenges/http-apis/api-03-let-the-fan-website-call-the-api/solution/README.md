# Solution — Let the Fan Website Call the API

The starter used `Access-Control-Allow-Origin: *` together with `Allow-Credentials: true`. Browsers reject that; the fan site needs the **exact** origin.

## Fix

1. Reflect `https://watch.22yards.test` only (never `*` when credentials are on).
2. Answer **OPTIONS** preflight with ACAO, ACC, Allow-Methods, Allow-Headers.
3. Credentialed **GET** from the fan origin includes the same ACAO + ACC.
4. Other origins (e.g. `https://evil.test`) must not get a permissive ACAO.

Language notes: `solution/python/README.md`, `solution/go/README.md`.

**Submit** in the editor.
