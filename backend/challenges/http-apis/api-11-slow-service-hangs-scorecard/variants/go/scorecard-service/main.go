package main
import ("bytes"; "encoding/json"; "fmt"; "io"; "net/http"; "os"; "strings"; "time")
func send(w http.ResponseWriter, status int, body any) { raw,_:=json.Marshal(body); w.Header().Set("Content-Type","application/json"); w.WriteHeader(status); _,_=w.Write(raw) }
func main(){
  port:=os.Getenv("SCORECARD_PORT"); if port==""{port=os.Getenv("SCORING_PORT")}; if port==""{port="8080"}
  upstream:=os.Getenv("MATCH_UPSTREAM"); if upstream==""{upstream="http://127.0.0.1:8081"}
  mux:=http.NewServeMux()
  mux.HandleFunc("/health", func(w http.ResponseWriter,r *http.Request){ send(w,200,map[string]any{"ok":true}) })
  mux.HandleFunc("/fan/matches/", func(w http.ResponseWriter,r *http.Request){
    // /fan/matches/{id}/xi
    parts:=strings.Split(strings.Trim(r.URL.Path,"/"),"/")
    if len(parts)!=4 || parts[0]!="fan" || parts[3]!="xi" { send(w,404,map[string]any{"error":"missing"}); return }
    body,_:=json.Marshal(map[string]string{"match_id":parts[2]})
    req,_:=http.NewRequest(http.MethodPost, upstream+"/match.v1.MatchService/GetPlayingXI", bytes.NewReader(body))
    req.Header.Set("Content-Type","application/json")
    if c:=r.Header.Get("X-Chaos"); c!="" { req.Header.Set("X-Chaos", c) }
    // Broken: huge timeout
    client:=&http.Client{Timeout: 30*time.Second}
    resp,err:=client.Do(req)
    if err!=nil { send(w,500,map[string]any{"error":err.Error()}); return }
    defer resp.Body.Close()
    raw,_:=io.ReadAll(resp.Body)
    w.Header().Set("Content-Type","application/json"); w.WriteHeader(resp.StatusCode); _,_=w.Write(raw)
  })
  fmt.Printf("scorecard-service listening on 127.0.0.1:%s\n", port)
  _=http.ListenAndServe("127.0.0.1:"+port, mux)
}
