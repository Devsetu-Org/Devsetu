# Solution — CORS (Go)

In the TravelBuddy service, only emit CORS headers when `Origin` equals `http://localhost:5173`:

```go
const frontendOrigin = "http://localhost:5173"

if origin == frontendOrigin {
	w.Header().Set("Access-Control-Allow-Origin", frontendOrigin)
	w.Header().Set("Access-Control-Allow-Credentials", "true")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
}
```

Handle OPTIONS preflight before the real handlers. Deny other origins (verify uses `http://localhost:9999`). Never combine `*` with credentials.

Errors: `Content-Type: application/problem+json` with `type`, `title`, `status`, `detail`, and a stable `code` — including framework validation and 404 — and CORS headers on those responses too.
