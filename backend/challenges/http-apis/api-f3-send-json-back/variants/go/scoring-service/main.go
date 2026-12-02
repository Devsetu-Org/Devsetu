package main

import (
	"crypto/rand"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"sync"
)

type ball struct {
	ID   string `json:"id"`
	Runs int    `json:"runs"`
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

func main() {
	port := os.Getenv("SCORING_PORT")
	if port == "" {
		port = "8080"
	}
	storePath = os.Getenv("STORE_PATH")
	if storePath == "" {
		storePath = "data/store.json"
	}

	http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"ok":true}`))
	})

	http.HandleFunc("/matches/", func(w http.ResponseWriter, r *http.Request) {
		rest := strings.TrimPrefix(r.URL.Path, "/matches/")
		parts := strings.Split(strings.Trim(rest, "/"), "/")
		if len(parts) == 1 && parts[0] != "" && r.Method == http.MethodGet {
			mu.Lock()
			defer mu.Unlock()
			s, err := loadStore()
			if err != nil {
				http.Error(w, "store", 500)
				return
			}
			m := s.Matches[parts[0]]
			if m == nil {
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(404)
				_, _ = w.Write([]byte(`{"error":"missing"}`))
				return
			}
			raw, _ := json.Marshal(m)
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(200)
			_, _ = w.Write(raw)
			return
		}
		if len(parts) == 2 && parts[1] == "balls" && r.Method == http.MethodPost {
			// TODO(api-f3): read body, parse JSON, validate runs, persist, 201 + Content-Type
			// bad JSON → 400
			_, _ = io.ReadAll(r.Body)
			_ = newID
			_ = saveStore
			w.WriteHeader(500)
			_, _ = w.Write([]byte(`{"error":"POST /balls not implemented"}`))
			return
		}
		w.WriteHeader(404)
	})

	addr := "127.0.0.1:" + port
	fmt.Printf("scoring-service listening on %s\n", addr)
	if err := http.ListenAndServe(addr, nil); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
