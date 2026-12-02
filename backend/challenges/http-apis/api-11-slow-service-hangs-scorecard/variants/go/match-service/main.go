package main
import ("encoding/json"; "fmt"; "io"; "net/http"; "os"; "sync"; "time")
var storePath string; var mu sync.Mutex; var hits = map[string]int{}
func load() map[string]any { b,_:=os.ReadFile(storePath); var d map[string]any; _=json.Unmarshal(b,&d); return d }
func send(w http.ResponseWriter, status int, body any) { raw,_:=json.Marshal(body); w.Header().Set("Content-Type","application/json"); w.WriteHeader(status); _,_=w.Write(raw) }
func main(){
  port:=os.Getenv("MATCH_PORT"); if port==""{port="8081"}
  storePath=os.Getenv("STORE_PATH"); if storePath==""{storePath="data/store.json"}
  mux:=http.NewServeMux()
  mux.HandleFunc("/health", func(w http.ResponseWriter,r *http.Request){ send(w,200,map[string]any{"ok":true}) })
  mux.HandleFunc("/match.v1.MatchService/GetPlayingXI", func(w http.ResponseWriter,r *http.Request){
    raw,_:=io.ReadAll(io.LimitReader(r.Body,1<<20)); var payload map[string]string; _=json.Unmarshal(raw,&payload)
    chaos:=r.Header.Get("X-Chaos"); mid:=payload["match_id"]
    if chaos=="slow" { time.Sleep(2*time.Second) }
    if chaos=="not_found" { send(w,404,map[string]any{"code":"NOT_FOUND"}); return }
    if chaos=="unavailable" { send(w,503,map[string]any{"code":"UNAVAILABLE"}); return }
    if chaos=="unavailable_then_ok" {
      mu.Lock(); hits[mid]++; n:=hits[mid]; mu.Unlock()
      if n<=2 { send(w,503,map[string]any{"code":"UNAVAILABLE"}); return }
    }
    d:=load(); matches,_:=d["matches"].(map[string]any); m,_:=matches[mid].(map[string]any)
    if m==nil { send(w,404,map[string]any{"code":"NOT_FOUND"}); return }
    send(w,200,map[string]any{"match_id":mid,"home":m["home"],"away":m["away"]})
  })
  fmt.Printf("match-service listening on 127.0.0.1:%s\n", port)
  _=http.ListenAndServe("127.0.0.1:"+port, mux)
}
