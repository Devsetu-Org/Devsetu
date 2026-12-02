// 22 Yards match-service.
package main

import (
	"crypto/rand"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
)

const leagueID = "league_chennai_corp"

type match struct {
	ID       string `json:"id"`
	LeagueID string `json:"league_id"`
	Home     string `json:"home"`
	Away     string `json:"away"`
	Venue    string `json:"venue"`
}

type store struct {
	LeagueID string            `json:"league_id"`
	Matches  map[string]*match `json:"matches"`
}

var (
	storePath string
	mu        sync.Mutex
)

func loadStore() (*store, error) {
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

func saveStore(s *store) error {
	b, err := json.MarshalIndent(s, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(storePath, append(b, '\n'), 0o644)
}

func newID() string {
	var b [5]byte
	_, _ = rand.Read(b[:])
	return fmt.Sprintf("m_%x", b[:])
}

func sendJSON(w http.ResponseWriter, status int, body any, extra map[string]string) {
	raw, _ := json.Marshal(body)
	w.Header().Set("Content-Type", "application/json")
	for k, v := range extra {
		w.Header().Set(k, v)
	}
	w.WriteHeader(status)
	_, _ = w.Write(raw)
}

func sendHTML(w http.ResponseWriter, status int, message string) {
	raw := []byte(fmt.Sprintf("<html><body><h1>%d</h1><p>%s</p></body></html>", status, message))
	w.Header().Set("Content-Type", "text/html")
	w.WriteHeader(status)
	_, _ = w.Write(raw)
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
	if _, err := os.Stat(storePath); err != nil {
		fmt.Fprintf(os.Stderr, "store missing: %v\n", err)
		os.Exit(1)
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		sendJSON(w, http.StatusOK, map[string]any{"ok": true}, nil)
	})
	mux.HandleFunc("/matches", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			sendHTML(w, http.StatusMethodNotAllowed, "method")
			return
		}
		// Broken on purpose: ignores wrong Content-Type.
		raw, _ := io.ReadAll(io.LimitReader(r.Body, 1<<20))
		var payload map[string]any
		if err := json.Unmarshal(raw, &payload); err != nil {
			sendHTML(w, http.StatusUnprocessableEntity, "bad json")
			return
		}
		home, _ := payload["home"].(string)
		away, _ := payload["away"].(string)
		home = strings.TrimSpace(home)
		away = strings.TrimSpace(away)
		if home == "" || away == "" {
			sendHTML(w, http.StatusUnprocessableEntity, "home and away required")
			return
		}
		venue, _ := payload["venue"].(string)

		mu.Lock()
		defer mu.Unlock()
		s, err := loadStore()
		if err != nil {
			sendHTML(w, http.StatusInternalServerError, "store")
			return
		}
		m := &match{
			ID:       newID(),
			LeagueID: leagueID,
			Home:     home,
			Away:     away,
			Venue:    strings.TrimSpace(venue),
		}
		s.Matches[m.ID] = m
		if err := saveStore(s); err != nil {
			sendHTML(w, http.StatusInternalServerError, "store")
			return
		}
		// Broken on purpose: 200 and no Location.
		sendJSON(w, http.StatusOK, m, nil)
	})
	mux.HandleFunc("/matches/", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			sendHTML(w, http.StatusMethodNotAllowed, "method")
			return
		}
		id := strings.TrimPrefix(r.URL.Path, "/matches/")
		id = strings.Trim(id, "/")
		if id == "" || strings.Contains(id, "/") {
			sendHTML(w, http.StatusNotFound, "missing")
			return
		}
		// Broken on purpose: never rejects unsatisfiable Accept.
		mu.Lock()
		defer mu.Unlock()
		s, err := loadStore()
		if err != nil {
			sendHTML(w, http.StatusInternalServerError, "store")
			return
		}
		m := s.Matches[id]
		if m == nil {
			sendHTML(w, http.StatusNotFound, "missing match")
			return
		}
		sendJSON(w, http.StatusOK, m, nil)
	})

	addr := "127.0.0.1:" + port
	fmt.Printf("match-service listening on %s (store %s)\n", addr, filepath.Clean(storePath))
	if err := http.ListenAndServe(addr, mux); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
