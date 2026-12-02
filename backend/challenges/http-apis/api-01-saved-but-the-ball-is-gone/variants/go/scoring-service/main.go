// 22 Yards scoring-service.
package main

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"

	"crypto/rand"
)

const injectFail = "__inject_server_error__"

type ball struct {
	ID       string `json:"id"`
	Runs     int    `json:"runs"`
	IsWicket bool   `json:"is_wicket"`
	IsWide   bool   `json:"is_wide"`
	IsNoball bool   `json:"is_noball"`
}

type match struct {
	ID     string `json:"id"`
	Status string `json:"status"`
	Balls  []ball `json:"balls"`
}

type store struct {
	Matches map[string]*match `json:"matches"`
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
	return fmt.Sprintf("b_%x", b[:])
}

func sendJSON(w http.ResponseWriter, status int, body any) {
	raw, _ := json.Marshal(body)
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(200)
	_, _ = w.Write(raw)
}

func main() {
	port := os.Getenv("SCORING_PORT")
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
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"ok":true}`))
	})
	mux.HandleFunc("/matches/", func(w http.ResponseWriter, r *http.Request) {
		path := strings.Trim(r.URL.Path, "/")
		parts := strings.Split(path, "/")
		if len(parts) != 3 || parts[0] != "matches" || parts[2] != "balls" {
			sendJSON(w, http.StatusNotFound, map[string]any{"ok": true, "error": "missing"})
			return
		}
		matchID := parts[1]

		mu.Lock()
		defer mu.Unlock()
		s, err := loadStore()
		if err != nil {
			sendJSON(w, http.StatusInternalServerError, map[string]any{"ok": true, "error": "store"})
			return
		}
		m := s.Matches[matchID]

		switch r.Method {
		case http.MethodGet:
			if m == nil {
				sendJSON(w, http.StatusNotFound, map[string]any{"ok": true, "error": "missing"})
				return
			}
			sendJSON(w, http.StatusOK, map[string]any{"balls": m.Balls})
		case http.MethodPost:
			raw, _ := io.ReadAll(io.LimitReader(r.Body, 1<<20))
			var payload map[string]any
			if err := json.Unmarshal(raw, &payload); err != nil {
				sendJSON(w, http.StatusUnprocessableEntity, map[string]any{"ok": true, "error": "bad json"})
				return
			}
			if m == nil {
				sendJSON(w, http.StatusNotFound, map[string]any{"ok": true, "ball": nil})
				return
			}
			if note, _ := payload["note"].(string); note == injectFail {
				sendJSON(w, http.StatusInternalServerError, map[string]any{"ok": true, "error": "boom"})
				return
			}
			runsVal, ok := payload["runs"].(float64)
			runs := int(runsVal)
			if !ok || float64(runs) != runsVal || runs < 0 || runs > 6 {
				sendJSON(w, http.StatusUnprocessableEntity, map[string]any{"ok": true, "error": "runs must be 0..6"})
				return
			}
			if m.Status != "live" {
				sendJSON(w, http.StatusUnprocessableEntity, map[string]any{"ok": true, "error": "innings not live"})
				return
			}
			b := ball{
				ID:       newID(),
				Runs:     runs,
				IsWicket: asBool(payload["is_wicket"]),
				IsWide:   asBool(payload["is_wide"]),
				IsNoball: asBool(payload["is_noball"]),
			}
			m.Balls = append(m.Balls, b)
			if err := saveStore(s); err != nil {
				sendJSON(w, http.StatusInternalServerError, map[string]any{"ok": true, "error": "store"})
				return
			}
			sendJSON(w, http.StatusCreated, map[string]any{"ball": b})
		default:
			sendJSON(w, http.StatusMethodNotAllowed, map[string]any{"ok": true, "error": "method"})
		}
	})

	addr := "127.0.0.1:" + port
	fmt.Printf("scoring-service listening on %s (store %s)\n", addr, filepath.Clean(storePath))
	if err := http.ListenAndServe(addr, mux); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func asBool(v any) bool {
	b, _ := v.(bool)
	return b
}
