package main
import ("encoding/json"; "fmt"; "io"; "net/http"; "os")
func load() map[string]any { b,_:=os.ReadFile(os.Getenv("STORE_PATH")); if len(b)==0 { b,_=os.ReadFile("data/store.json") }; var d map[string]any; _=json.Unmarshal(b,&d); return d }
func send(w http.ResponseWriter, status int, body any) { raw,_:=json.Marshal(body); w.Header().Set("Content-Type","application/json"); w.WriteHeader(status); _,_=w.Write(raw) }
func side(s map[string]any) map[string]any {
  var players []map[string]any
  for _, raw := range s["players"].([]any) {
    p:=raw.(map[string]any)
    players=append(players, map[string]any{"id":p["id"],"name":p["name"],"batting_order":p["batting_order"],"is_wicket_keeper":p["is_wicket_keeper"]})
  }
  return map[string]any{"team_id":s["team_id"],"team_name":s["team_name"],"players":players}
}
func main(){
  port:=os.Getenv("MATCH_PORT"); if port==""{port=os.Getenv("SCORING_PORT")}; if port==""{port="8080"}
  mux:=http.NewServeMux()
  mux.HandleFunc("/health", func(w http.ResponseWriter,r *http.Request){ send(w,200,map[string]any{"ok":true}) })
  mux.HandleFunc("/match.v1.MatchService/GetPlayingXI", func(w http.ResponseWriter,r *http.Request){
    raw,_:=io.ReadAll(io.LimitReader(r.Body,1<<20)); var payload map[string]string; _=json.Unmarshal(raw,&payload)
    d:=load(); matches:=d["matches"].(map[string]any); m,_:=matches[payload["match_id"]].(map[string]any)
    if m==nil { send(w,404,map[string]any{"code":"NOT_FOUND"}); return }
    send(w,200,map[string]any{"match_id":m["id"],"home":side(m["home"].(map[string]any)),"away":side(m["away"].(map[string]any))})
  })
  fmt.Printf("match-service listening on 127.0.0.1:%s\n", port)
  _=http.ListenAndServe("127.0.0.1:"+port, mux)
}
