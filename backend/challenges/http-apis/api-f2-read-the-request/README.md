# Read the Request

Every request has a **method** and a **path**. Route on both.

`GET /health` already works. Implement `GET /matches/{id}`:

- known match → **200** with the match JSON from the store
- unknown id → **404**
- `POST /matches/{id}` (wrong method on that resource) → **405**
- anything else → **404**

Then **Submit**.
