// 22 Yards match-service — RPC stubs; implement REST.
package main

import (
	"crypto/rand"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"sync"
)

const league = "league_chennai_corp"

type match struct {
	ID           string `json:"id"`
	LeagueID     string `json:"league_id"`
	HomeTeamID   string `json:"home_team_id"`
	AwayTeamID   string `json:"away_team_id"`
	Venue        string `json:"venue"`
	ScheduledAt  string `json:"scheduled_at"`
	Status       string `json:"status"`
}

type store struct {
	LeagueID string            `json:"league_id"`
	Matches  map[string]*match `json:"matches"`
}

var (
	storePath string
	mu        sync.Mutex
)

func load() (*store, error) {
	b, err := os.ReadFile(storePath)
	if err != nil {
		return nil, err
	}
	var s store
	if err := json.Unmarshal(b, &s); err != nil {
		return nil, err
	}
	if s.Matches == nil {
		s.Matches = map[string]*match{}
	}
	return &s, nil
}

func save(s *store) error {
	b, err := json.MarshalIndent(s, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(storePath, append(b, '\n'), 0o644)
}

func send(w http.ResponseWriter, status int, body any, hdr map[string]string) {
	raw, _ := json.Marshal(body)
	w.Header().Set("Content-Type", "application/json")
	for k, v := range hdr {
		w.Header().Set(k, v)
	}
	w.WriteHeader(status)
	_, _ = w.Write(raw)
}

func newID() string {
	var b [5]byte
	_, _ = rand.Read(b[:])
	return fmt.Sprintf("m_%x", b[:])
}

func main() {
	port := os.Getenv("MATCH_PORT")
	if port == "" {
		port = os.Getenv("SCORING_PORT")
	}
	if port == "" {
		port = "8080"
	}
	storePath = os.Getenv("STORE_PATH")
	if storePath == "" {
		storePath = "data/store.json"
	}
	mux := http.NewServeMux()
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		send(w, 200, map[string]any{"ok": true}, nil)
	})
	mux.HandleFunc("/listMatches", func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		defer mu.Unlock()
		s, _ := load()
		items := make([]*match, 0, len(s.Matches))
		for _, m := range s.Matches {
			items = append(items, m)
		}
		send(w, 200, map[string]any{"matches": items}, nil)
	})
	mux.HandleFunc("/createMatch", func(w http.ResponseWriter, r *http.Request) {
		raw, _ := io.ReadAll(io.LimitReader(r.Body, 1<<20))
		var payload map[string]any
		_ = json.Unmarshal(raw, &payload)
		mu.Lock()
		defer mu.Unlock()
		s, _ := load()
		m := &match{
			ID: newID(), LeagueID: league,
			HomeTeamID: fmt.Sprint(payload["home_team_id"]),
			AwayTeamID: fmt.Sprint(payload["away_team_id"]),
			Venue: fmt.Sprint(payload["venue"]),
			ScheduledAt: fmt.Sprint(payload["scheduled_at"]),
			Status: "scheduled",
		}
		s.Matches[m.ID] = m
		_ = save(s)
		send(w, 200, m, nil)
	})
	fmt.Printf("match-service listening on 127.0.0.1:%s\n", port)
	_ = http.ListenAndServe("127.0.0.1:"+port, mux)
}
