package main
import ("encoding/json"; "fmt"; "io"; "net/http"; "os"; "sync")
var storePath string; var mu sync.Mutex
func load() map[string]any {
  b,_:=os.ReadFile(storePath); var d map[string]any; _=json.Unmarshal(b,&d); return d
}
func send(w http.ResponseWriter, status int, body any) {
  raw,_:=json.Marshal(body); w.Header().Set("Content-Type","application/json"); w.WriteHeader(status); _,_=w.Write(raw)
}
func main(){
  port:=os.Getenv("MATCH_PORT"); if port==""{port=os.Getenv("SCORING_PORT")}; if port==""{port="8080"}
  storePath=os.Getenv("STORE_PATH"); if storePath==""{storePath="data/store.json"}
  mux:=http.NewServeMux()
  mux.HandleFunc("/health", func(w http.ResponseWriter,r *http.Request){ send(w,200,map[string]any{"ok":true}) })
  mux.HandleFunc("/matches/", func(w http.ResponseWriter,r *http.Request){
    // REST squad only
    if r.Method!=http.MethodGet { send(w,405,map[string]any{"error":"method"}); return }
    // /matches/{id}/squad
    send(w,200,map[string]any{"squadHome":map[string]any{},"squadAway":map[string]any{}})
  })
  mux.HandleFunc("/match.v1.MatchService/GetPlayingXI", func(w http.ResponseWriter,r *http.Request){
    _,_=io.ReadAll(io.LimitReader(r.Body,1<<20))
    send(w,501,map[string]any{"code":"unimplemented","message":"GetPlayingXI not implemented"})
  })
  fmt.Printf("match-service listening on 127.0.0.1:%s\n", port)
  _=http.ListenAndServe("127.0.0.1:"+port, mux)
}
