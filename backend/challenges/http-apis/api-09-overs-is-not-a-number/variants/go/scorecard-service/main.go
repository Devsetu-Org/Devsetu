package main
import ("encoding/json"; "fmt"; "net/http"; "os")
func send(w http.ResponseWriter, status int, body any, hdr map[string]string) {
  raw,_:=json.Marshal(body); w.Header().Set("Content-Type","application/json")
  for k,v:=range hdr { w.Header().Set(k,v) }; w.WriteHeader(status); _,_=w.Write(raw)
}
func main(){
  port:=os.Getenv("SCORECARD_PORT"); if port==""{port=os.Getenv("SCORING_PORT")}; if port==""{port="8080"}
  storePath:=os.Getenv("STORE_PATH"); if storePath==""{storePath="data/store.json"}
  mux:=http.NewServeMux()
  mux.HandleFunc("/health", func(w http.ResponseWriter,r *http.Request){ send(w,200,map[string]any{"ok":true},nil) })
  mux.HandleFunc("/scorecard/m_local_t20", func(w http.ResponseWriter,r *http.Request){
    b,_:=os.ReadFile(storePath); var d map[string]any; _=json.Unmarshal(b,&d)
    balls:=int(d["match"].(map[string]any)["balls_bowled"].(float64))
    overs:=float64(balls/6) + float64(balls%6)/10.0
    send(w,200,map[string]any{"match_id":"m_local_t20","overs":overs},nil)
  })
  fmt.Printf("scorecard-service listening on 127.0.0.1:%s\n", port)
  _=http.ListenAndServe("127.0.0.1:"+port, mux)
}
