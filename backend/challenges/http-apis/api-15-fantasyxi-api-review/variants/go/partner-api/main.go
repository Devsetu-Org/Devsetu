package main
import ("crypto/rand"; "encoding/json"; "fmt"; "io"; "net/http"; "os"; "strconv"; "strings"; "sync")
var storePath string; var mu sync.Mutex
func load() map[string]any { b,_:=os.ReadFile(storePath); var d map[string]any; _=json.Unmarshal(b,&d); return d }
func save(d map[string]any) { b,_:=json.MarshalIndent(d,"","  "); _=os.WriteFile(storePath, append(b,'\n'), 0644) }
func send(w http.ResponseWriter, status int, body any) { raw,_:=json.Marshal(body); w.Header().Set("Content-Type","application/json"); w.WriteHeader(status); _,_=w.Write(raw) }
func nid(prefix string) string { var b [4]byte; _,_=rand.Read(b[:]); return fmt.Sprintf("%s_%x", prefix, b[:]) }
func main(){
  port:=os.Getenv("PARTNER_PORT"); if port==""{port=os.Getenv("SCORING_PORT")}; if port==""{port="8080"}
  storePath=os.Getenv("STORE_PATH"); if storePath==""{storePath="data/store.json"}
  mux:=http.NewServeMux()
  mux.HandleFunc("/health", func(w http.ResponseWriter,r *http.Request){ send(w,200,map[string]any{"ok":true}) })
  mux.HandleFunc("/", func(w http.ResponseWriter,r *http.Request){
    // Intentionally minimal broken surface — learners typically use Python for this capstone.
    send(w,501,map[string]any{"error":"implement partner-api (see Python starter as reference shape)"})
  })
  // Provide enough routes that health + structure exist; Go learners port the Python bugs/fixes.
  mux.HandleFunc("/matches/", func(w http.ResponseWriter,r *http.Request){
    mu.Lock(); defer mu.Unlock(); d:=load()
    parts:=strings.Split(strings.Trim(r.URL.Path,"/"),"/")
    if r.Method==http.MethodGet && len(parts)==2 {
      matches,_:=d["matches"].(map[string]any); m,_:=matches[parts[1]].(map[string]any)
      if m==nil { send(w,404,map[string]any{"error":"missing"}); return }
      send(w,200,m); return
    }
    if r.Method==http.MethodPost && len(parts)==3 && parts[2]=="balls" {
      raw,_:=io.ReadAll(io.LimitReader(r.Body,1<<20)); var payload map[string]any; _=json.Unmarshal(raw,&payload)
      matches,_:=d["matches"].(map[string]any); m,_:=matches[parts[1]].(map[string]any)
      if m==nil { send(w,200,map[string]any{"ok":true,"error":"bad"}); return }
      runs,_:=payload["runs"].(float64)
      ball:=map[string]any{"id":nid("b"),"runs":int(runs)}
      balls,_:=m["balls"].([]any); m["balls"]=append(balls, ball); save(d)
      send(w,200,map[string]any{"ball":ball}); return
    }
    if r.Method==http.MethodPatch && len(parts)==2 {
      raw,_:=io.ReadAll(io.LimitReader(r.Body,1<<20)); var payload map[string]any; _=json.Unmarshal(raw,&payload)
      matches,_:=d["matches"].(map[string]any); m,_:=matches[parts[1]].(map[string]any)
      if m==nil { send(w,404,map[string]any{"error":"missing"}); return }
      if v,ok:=payload["venue"].(string); ok { m["venue"]=v }
      save(d); send(w,200,m); return
    }
    send(w,404,map[string]any{"error":"missing"})
  })
  mux.HandleFunc("/leagues/", func(w http.ResponseWriter,r *http.Request){
    mu.Lock(); defer mu.Unlock(); d:=load()
    page,_:=strconv.Atoi(r.URL.Query().Get("page")); if page<1 { page=1 }
    limit,_:=strconv.Atoi(r.URL.Query().Get("limit")); if limit<1 { limit=3 }
    fixtures,_:=d["fixtures"].([]any)
    start:=(page-1)*limit; end:=start+limit; if start>len(fixtures){start=len(fixtures)}; if end>len(fixtures){end=len(fixtures)}
    send(w,200,map[string]any{"items":fixtures[start:end],"page":page})
  })
  mux.HandleFunc("/v2/scorecard/", func(w http.ResponseWriter,r *http.Request){
    mu.Lock(); defer mu.Unlock(); d:=load()
    mid:=strings.TrimPrefix(r.URL.Path,"/v2/scorecard/")
    matches,_:=d["matches"].(map[string]any); m,_:=matches[mid].(map[string]any)
    if m==nil { send(w,404,map[string]any{"error":"missing"}); return }
    balls:=int(m["balls_bowled"].(float64)); overs:=float64(balls/6)+float64(balls%6)/10.0
    send(w,200,map[string]any{"match_id":mid,"overs":overs})
  })
  fmt.Printf("partner-api listening on 127.0.0.1:%s\n", port)
  _=http.ListenAndServe("127.0.0.1:"+port, mux)
}
