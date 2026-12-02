package main
import ("encoding/json"; "fmt"; "io"; "net/http"; "os"; "strings"; "sync")
type store struct{ Matches map[string]map[string]any `json:"matches"` }
var storePath string; var mu sync.Mutex
func load() (*store, error) { b,e:=os.ReadFile(storePath); if e!=nil{return nil,e}; var s store; _=json.Unmarshal(b,&s); if s.Matches==nil{s.Matches=map[string]map[string]any{}}; return &s,nil }
func save(s *store) error { b,_:=json.MarshalIndent(s,"","  "); return os.WriteFile(storePath, append(b,'\n'), 0644) }
func public(m map[string]any) map[string]any { out:=map[string]any{}; for k,v:=range m { if k!="version" { out[k]=v } }; return out }
func send(w http.ResponseWriter, status int, body any, hdr map[string]string) {
  raw,_:=json.Marshal(body); w.Header().Set("Content-Type","application/json")
  for k,v:=range hdr { w.Header().Set(k,v) }; w.WriteHeader(status); _,_=w.Write(raw)
}
func main(){
  port:=os.Getenv("MATCH_PORT"); if port==""{port=os.Getenv("SCORING_PORT")}; if port==""{port="8080"}
  storePath=os.Getenv("STORE_PATH"); if storePath==""{storePath="data/store.json"}
  mux:=http.NewServeMux()
  mux.HandleFunc("/health", func(w http.ResponseWriter,r *http.Request){ send(w,200,map[string]any{"ok":true},nil) })
  mux.HandleFunc("/matches/", func(w http.ResponseWriter,r *http.Request){
    id:=strings.Trim(strings.TrimPrefix(r.URL.Path,"/matches/"),"/")
    if id=="" || strings.Contains(id,"/") { send(w,404,map[string]any{"error":"missing"},nil); return }
    mu.Lock(); defer mu.Unlock(); s,_:=load(); m:=s.Matches[id]
    if r.Method==http.MethodGet {
      if m==nil { send(w,404,map[string]any{"error":"missing"},nil); return }
      send(w,200,public(m),nil); return
    }
    if r.Method!=http.MethodPatch { send(w,405,map[string]any{"error":"method"},nil); return }
    raw,_:=io.ReadAll(io.LimitReader(r.Body,1<<20)); var payload map[string]any; _=json.Unmarshal(raw,&payload)
    if m==nil { send(w,404,map[string]any{"error":"missing"},nil); return }
    if v,ok:=payload["venue"].(string); ok { m["venue"]=v }
    if v,ok:=payload["scheduled_at"].(string); ok { m["scheduled_at"]=v }
    ver:=1; if x,ok:=m["version"].(float64); ok { ver=int(x) }
    m["version"]=ver+1; _=save(s); send(w,200,public(m),nil)
  })
  fmt.Printf("match-service listening on 127.0.0.1:%s\n", port)
  _=http.ListenAndServe("127.0.0.1:"+port, mux)
}
