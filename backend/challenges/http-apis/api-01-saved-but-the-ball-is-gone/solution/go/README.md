# Solution — "Saved" but the Ball Is Gone (Go)

The scorer app treats **any 2xx** as success. `sendJSON` ignored `status` and always called `WriteHeader(200)`.

## Fix

In `~/22yards/scoring-service/main.go`:

```go
func sendJSON(w http.ResponseWriter, status int, body any) {
	raw, _ := json.Marshal(body)
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_, _ = w.Write(raw)
}
```

## Restart and check

```bash
~/22yards/bin/restart-scoring
curl -sS -o /dev/null -w '%{http_code}\n' -X POST \
  -H 'Content-Type: application/json' -d '{"runs":4}' \
  http://127.0.0.1:8080/matches/m_local_t20/balls
# 201
curl -sS -o /dev/null -w '%{http_code}\n' -X POST \
  -H 'Content-Type: application/json' -d '{"runs":1}' \
  http://127.0.0.1:8080/matches/m_missing/balls
# 404
```

Then **Submit**.
