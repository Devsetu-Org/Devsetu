package main
import ("crypto/rand"; "encoding/json"; "fmt"; "io"; "net/http"; "os"; "strings"; "sync")
type ball struct{ ID string `json:"id"`; Runs int `json:"runs"` }
type match struct{ ID, Status string; Runs, Wickets int; Balls []ball `json:"balls"` }
type store struct{ Matches map[string]*match `json:"matches"` }
var storePath string; var mu sync.Mutex
var subs = map[string][]chan map[string]any{}
func load() (*store, error) { b,e:=os.ReadFile(storePath); if e!=nil{return nil,e}; var s store; _=json.Unmarshal(b,&s); if s.Matches==nil{s.Matches=map[string]*match{}}; return &s,nil }
func save(s *store) error { b,_:=json.MarshalIndent(s,"","  "); return os.WriteFile(storePath, append(b,'\n'), 0644) }
func sendJSON(w http.ResponseWriter, status int, body any) { raw,_:=json.Marshal(body); w.Header().Set("Content-Type","application/json"); w.WriteHeader(status); _,_=w.Write(raw) }
func newID() string { var b [4]byte; _,_=rand.Read(b[:]); return fmt.Sprintf("b_%x", b[:]) }
func publish(id string, ev map[string]any) {
  mu.Lock(); defer mu.Unlock()
  for _, ch := range subs[id] { select { case ch <- ev: default: } }
}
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
      flusher, _ := w.(http.Flusher)
      // Broken: always replay all balls
      for _, b := range m.Balls {
        payload,_:=json.Marshal(map[string]any{"ball":b,"runs":m.Runs,"wickets":m.Wickets})
        fmt.Fprintf(w, "id: %s\nevent: ball\ndata: %s\n\n", b.ID, payload)
        if flusher!=nil { flusher.Flush() }
      }
      ch:=make(chan map[string]any, 16)
      mu.Lock(); subs[id]=append(subs[id], ch); mu.Unlock()
      defer func(){ mu.Lock(); defer mu.Unlock(); out:=subs[id][:0]; for _,c:=range subs[id]{ if c!=ch { out=append(out,c) } }; subs[id]=out }()
      for ev := range ch {
        bid,_:=ev["ball"].(map[string]any)["id"].(string)
        payload,_:=json.Marshal(ev)
        fmt.Fprintf(w, "id: %s\nevent: ball\ndata: %s\n\n", bid, payload)
        if flusher!=nil { flusher.Flush() }
      }
      return
    }
    if parts[2]=="balls" && r.Method==http.MethodPost {
      raw,_:=io.ReadAll(io.LimitReader(r.Body,1<<20)); var payload map[string]any; _=json.Unmarshal(raw,&payload)
      mu.Lock(); s,_:=load(); m:=s.Matches[id]
      if m==nil { mu.Unlock(); sendJSON(w,404,map[string]any{"error":"missing"}); return }
      runs:=0; if v,ok:=payload["runs"].(float64); ok { runs=int(v) }
      b:=ball{ID:newID(), Runs:runs}; m.Balls=append(m.Balls,b); m.Runs+=runs; _=save(s); mu.Unlock()
      ev:=map[string]any{"ball":b,"runs":m.Runs,"wickets":m.Wickets}; publish(id, ev); sendJSON(w,201,ev); return
    }
    sendJSON(w,404,map[string]any{"error":"missing"})
  })
  fmt.Printf("scorecard-service listening on 127.0.0.1:%s\n", port)
  _=http.ListenAndServe("127.0.0.1:"+port, mux)
}
