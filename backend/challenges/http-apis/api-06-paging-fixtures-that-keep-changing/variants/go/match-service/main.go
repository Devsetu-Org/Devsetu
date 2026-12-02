package main
import ("encoding/json"; "fmt"; "io"; "net/http"; "os"; "sort"; "strconv"; "strings"; "sync")
type match struct{ ID, LeagueID, ScheduledAt, Venue, Status string }
func (m match) MarshalJSON() ([]byte, error) {
  return json.Marshal(map[string]string{"id":m.ID,"league_id":m.LeagueID,"scheduled_at":m.ScheduledAt,"venue":m.Venue,"status":m.Status})
}
type store struct{ LeagueID string `json:"league_id"`; Matches map[string]map[string]string `json:"matches"` }
var storePath string; var mu sync.Mutex
func load() (*store, error) { b,e:=os.ReadFile(storePath); if e!=nil{return nil,e}; var s store; _=json.Unmarshal(b,&s); if s.Matches==nil{s.Matches=map[string]map[string]string{}}; return &s,nil }
func save(s *store) error { b,_:=json.MarshalIndent(s,"","  "); return os.WriteFile(storePath, append(b,'\n'), 0644) }
func send(w http.ResponseWriter, status int, body any) { raw,_:=json.Marshal(body); w.Header().Set("Content-Type","application/json"); w.WriteHeader(status); _,_=w.Write(raw) }
func main(){
  port:=os.Getenv("MATCH_PORT"); if port==""{port=os.Getenv("SCORING_PORT")}; if port==""{port="8080"}
  storePath=os.Getenv("STORE_PATH"); if storePath==""{storePath="data/store.json"}
  mux:=http.NewServeMux()
  mux.HandleFunc("/health", func(w http.ResponseWriter,r *http.Request){ send(w,200,map[string]any{"ok":true}) })
  mux.HandleFunc("/leagues/", func(w http.ResponseWriter,r *http.Request){
    parts:=strings.Split(strings.Trim(r.URL.Path,"/"),"/")
    if len(parts)!=3 || parts[2]!="matches" { send(w,404,map[string]any{"error":"missing"}); return }
    mu.Lock(); defer mu.Unlock(); s,_:=load()
    if r.Method==http.MethodPost {
      raw,_:=io.ReadAll(io.LimitReader(r.Body,1<<20)); var payload map[string]string; _=json.Unmarshal(raw,&payload)
      mid:=payload["id"]; if mid==""{mid="m_ins_"+fmt.Sprintf("%d",len(s.Matches)+1)}
      m:=map[string]string{"id":mid,"league_id":parts[1],"scheduled_at":payload["scheduled_at"],"venue":payload["venue"],"status":"scheduled"}
      if m["scheduled_at"]==""{m["scheduled_at"]="2026-11-01T00:00:00Z"}
      s.Matches[mid]=m; _=save(s); send(w,201,m); return
    }
    items:=make([]map[string]string,0,len(s.Matches))
    for _,m:=range s.Matches { items=append(items,m) }
    sort.Slice(items, func(i,j int) bool {
      if items[i]["scheduled_at"]==items[j]["scheduled_at"]{ return items[i]["id"]<items[j]["id"] }
      return items[i]["scheduled_at"]<items[j]["scheduled_at"]
    })
    page,_:=strconv.Atoi(r.URL.Query().Get("page")); if page<1{page=1}
    limit,_:=strconv.Atoi(r.URL.Query().Get("limit")); if limit<1{limit=5}
    start:=(page-1)*limit; end:=start+limit; if start>len(items){start=len(items)}; if end>len(items){end=len(items)}
    send(w,200,map[string]any{"items":items[start:end],"page":page,"limit":limit})
  })
  fmt.Printf("match-service listening on 127.0.0.1:%s\n", port)
  _=http.ListenAndServe("127.0.0.1:"+port, mux)
}
