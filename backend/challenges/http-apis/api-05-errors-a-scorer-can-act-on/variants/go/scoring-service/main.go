package main
import ("crypto/rand"; "encoding/json"; "fmt"; "io"; "net/http"; "os"; "strings"; "sync")
type ball struct{ ID string `json:"id"`; Runs int `json:"runs"`; Legal bool `json:"legal"` }
type match struct {
  ID string `json:"id"`; Status string `json:"status"`
  LegalBallsInOver int `json:"legal_balls_in_over"`; Balls []ball `json:"balls"`
}
type store struct{ Matches map[string]*match `json:"matches"` }
var storePath string; var mu sync.Mutex
func load() (*store, error) {
  b, e := os.ReadFile(storePath); if e != nil { return nil, e }
  var s store; if e = json.Unmarshal(b, &s); e != nil { return nil, e }
  if s.Matches == nil { s.Matches = map[string]*match{} }; return &s, nil
}
func save(s *store) error { b, _ := json.MarshalIndent(s, "", "  "); return os.WriteFile(storePath, append(b, '\n'), 0644) }
func send(w http.ResponseWriter, status int, body any) {
  raw, _ := json.Marshal(body); w.Header().Set("Content-Type", "application/json"); w.WriteHeader(status); _, _ = w.Write(raw)
}
func main() {
  port := os.Getenv("SCORING_PORT"); if port == "" { port = "8080" }
  storePath = os.Getenv("STORE_PATH"); if storePath == "" { storePath = "data/store.json" }
  mux := http.NewServeMux()
  mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) { send(w, 200, map[string]any{"ok": true}) })
  mux.HandleFunc("/matches/", func(w http.ResponseWriter, r *http.Request) {
    if r.Method != http.MethodPost { send(w, 404, map[string]any{"error": "bad"}); return }
    parts := strings.Split(strings.Trim(r.URL.Path, "/"), "/")
    if len(parts) != 3 || parts[0] != "matches" || parts[2] != "balls" { send(w, 404, map[string]any{"error": "bad"}); return }
    raw, _ := io.ReadAll(io.LimitReader(r.Body, 1<<20)); var payload map[string]any
    if json.Unmarshal(raw, &payload) != nil { send(w, 422, map[string]any{"error": "bad"}); return }
    mu.Lock(); defer mu.Unlock(); s, _ := load(); m := s.Matches[parts[1]]
    if m == nil { send(w, 404, map[string]any{"error": "bad"}); return }
    if m.Status != "live" { send(w, 422, map[string]any{"error": "bad"}); return }
    runsVal, ok := payload["runs"].(float64); runs := int(runsVal)
    if !ok || float64(runs) != runsVal || runs < 0 || runs > 6 { send(w, 422, map[string]any{"error": "bad"}); return }
    legal := true
    if v, _ := payload["is_wide"].(bool); v { legal = false }
    if v, _ := payload["is_noball"].(bool); v { legal = false }
    if legal && m.LegalBallsInOver >= 6 { send(w, 422, map[string]any{"error": "bad"}); return }
    var b5 [4]byte; _, _ = rand.Read(b5[:])
    b := ball{ID: fmt.Sprintf("b_%x", b5[:]), Runs: runs, Legal: legal}
    m.Balls = append(m.Balls, b); if legal { m.LegalBallsInOver++ }; _ = save(s)
    send(w, 201, map[string]any{"ball": b})
  })
  fmt.Printf("scoring-service listening on 127.0.0.1:%s\n", port)
  _ = http.ListenAndServe("127.0.0.1:"+port, mux)
}
