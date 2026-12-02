package main
import ("encoding/json"; "fmt"; "io"; "net/http"; "os"; "strings"; "sync"; "time"; "crypto/rand")
type ball struct{ ID string `json:"id"`; Runs int `json:"runs"` }
type match struct{ ID, Status string; Runs, Wickets int; Balls []ball `json:"balls"` }
type store struct{ Matches map[string]*match `json:"matches"` }
var storePath string; var mu sync.Mutex
func load() (*store, error) { b,e:=os.ReadFile(storePath); if e!=nil{return nil,e}; var s store; _=json.Unmarshal(b,&s); if s.Matches==nil{s.Matches=map[string]*match{}}; return &s,nil }
func save(s *store) error { b,_:=json.MarshalIndent(s,"","  "); return os.WriteFile(storePath, append(b,'\n'), 0644) }
func sendJSON(w http.ResponseWriter, status int, body any) { raw,_:=json.Marshal(body); w.Header().Set("Content-Type","application/json"); w.WriteHeader(status); _,_=w.Write(raw) }
func newID() string { var b [4]byte; _,_=rand.Read(b[:]); return fmt.Sprintf("b_%x", b[:]) }
func main(){
  port:=os.Getenv("SCORECARD_PORT"); if port==""{port=os.Getenv("SCORING_PORT")}; if port==""{port="8080"}
  storePath=os.Getenv("STORE_PATH"); if storePath==""{storePath="data/store.json"}
  mux:=http.NewServeMux()
  mux.HandleFunc("/health", func(w http.ResponseWriter,r *http.Request){ sendJSON(w,200,map[string]any{"ok":true}) })
  mux.HandleFunc("/matches/", func(w http.ResponseWriter,r *http.Request){
    parts:=strings.Split(strings.Trim(r.URL.Path,"/"),"/")
    if len(parts)!=3 { sendJSON(w,404,map[string]any{"error":"missing"}); return }
    id:=parts[1]
    if parts[2]=="stream" && r.Method==http.MethodGet {
      mu.Lock(); s,_:=load(); m:=s.Matches[id]; mu.Unlock()
      if m==nil { sendJSON(w,404,map[string]any{"error":"unknown_match"}); return }
      w.Header().Set("Content-Type","text/event-stream"); w.Header().Set("Cache-Control","no-cache"); w.WriteHeader(200)
      _,_=w.Write([]byte(": connected\n\n")); if f,ok:=w.(http.Flusher); ok { f.Flush() }
      time.Sleep(8*time.Second); return
    }
    if parts[2]=="balls" && r.Method==http.MethodPost {
      raw,_:=io.ReadAll(io.LimitReader(r.Body,1<<20)); var payload map[string]any; _=json.Unmarshal(raw,&payload)
      mu.Lock(); defer mu.Unlock(); s,_:=load(); m:=s.Matches[id]
      if m==nil { sendJSON(w,404,map[string]any{"error":"missing"}); return }
      runs:=0; if v,ok:=payload["runs"].(float64); ok { runs=int(v) }
      b:=ball{ID:newID(), Runs:runs}; m.Balls=append(m.Balls,b); m.Runs+=runs; _=save(s)
      sendJSON(w,201,map[string]any{"ball":b,"runs":m.Runs,"wickets":m.Wickets}); return
    }
    sendJSON(w,404,map[string]any{"error":"missing"})
  })
  fmt.Printf("scorecard-service listening on 127.0.0.1:%s\n", port)
  _=http.ListenAndServe("127.0.0.1:"+port, mux)
}
