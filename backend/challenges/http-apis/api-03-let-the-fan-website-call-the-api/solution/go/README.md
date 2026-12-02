# Solution — CORS (Go)

In `scorecard-service/main.go`, only emit CORS headers when `Origin` equals `https://watch.22yards.test`:

```go
func corsHeaders(r *http.Request) map[string]string {
	if r.Header.Get("Origin") != fanOrigin {
		return nil
	}
	return map[string]string{
		"Access-Control-Allow-Origin":      fanOrigin,
		"Access-Control-Allow-Credentials": "true",
		"Access-Control-Allow-Methods":     "GET, POST, OPTIONS",
		"Access-Control-Allow-Headers":     "Content-Type, Authorization",
		"Vary":                             "Origin",
	}
}
```

Never combine `*` with `Allow-Credentials: true`.
