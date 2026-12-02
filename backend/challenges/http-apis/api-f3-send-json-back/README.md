# Send JSON Back

A response is a **status line**, **headers**, and a **body**.

`GET /health` and `GET /matches/{id}` already work. Implement `POST /matches/{id}/balls`:

- Read `Content-Length`, parse the JSON body (`runs` required, 0–6)
- Bad JSON → **400**
- Success → **201** with `Content-Type: application/json` and `{"ball": {…}}`
- Persist the ball in the store

Then **Submit**.
