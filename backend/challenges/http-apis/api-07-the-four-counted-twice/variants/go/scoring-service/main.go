package main
import ("crypto/rand"; "encoding/json"; "fmt"; "io"; "net/http"; "os"; "strings"; "sync")
type ball struct{ ID string `json:"id"`; Runs int `json:"runs"` }
type match struct{ ID, Status string; Balls []ball `json:"balls"` }
type store struct{ Matches map[string]*match `json:"matches"` }
var storePath string; var mu sync.Mutex
func load() (*store, error) { b,e:=os.ReadFile(storePath); if e!=nil{return nil,e}; var s store; _=json.Unmarshal(b,&s); if s.Matches==nil{s.Matches=map[string]*match{}}; return &s,nil }
func save(s *store) error { b,_:=json.MarshalIndent(s,"","  "); return os.WriteFile(storePath, append(b,'\n'), 0644) }
func send(w http.ResponseWriter, status int, body any) { raw,_:=json.Marshal(body); w.Header().Set("Content-Type","application/json"); w.WriteHeader(status); _,_=w.Write(raw) }
func main(){
  port:=os.Getenv("SCORING_PORT"); if port==""{port="8080"}
  storePath=os.Getenv("STORE_PATH"); if storePath==""{storePath="data/store.json"}
  mux:=http.NewServeMux()
  mux.HandleFunc("/health", func(w http.ResponseWriter,r *http.Request){ send(w,200,map[string]any{"ok":true}) })
  mux.HandleFunc("/matches/", func(w http.ResponseWriter,r *http.Request){
    parts:=strings.Split(strings.Trim(r.URL.Path,"/"),"/")
    if len(parts)!=3 || parts[0]!="matches" || parts[2]!="balls" { send(w,404,map[string]any{"error":"missing"}); return }
    mu.Lock(); defer mu.Unlock(); s,_:=load(); m:=s.Matches[parts[1]]
    if r.Method==http.MethodGet {
      if m==nil { send(w,404,map[string]any{"error":"missing"}); return }
      send(w,200,map[string]any{"balls":m.Balls}); return
    }
    if r.Method!=http.MethodPost { send(w,405,map[string]any{"error":"method"}); return }
    raw,_:=io.ReadAll(io.LimitReader(r.Body,1<<20)); var payload map[string]any; _=json.Unmarshal(raw,&payload)
    if m==nil { send(w,404,map[string]any{"error":"missing"}); return }
    runsVal,ok:=payload["runs"].(float64); runs:=int(runsVal)
    if !ok || float64(runs)!=runsVal || runs<0 || runs>6 { send(w,422,map[string]any{"error":"runs"}); return }
    var b5 [4]byte; _,_=rand.Read(b5[:]); b:=ball{ID:fmt.Sprintf("b_%x",b5[:]), Runs:runs}
    m.Balls=append(m.Balls,b); _=save(s); send(w,201,map[string]any{"ball":b})
  })
  fmt.Printf("scoring-service listening on 127.0.0.1:%s\n", port)
  _=http.ListenAndServe("127.0.0.1:"+port, mux)
}
