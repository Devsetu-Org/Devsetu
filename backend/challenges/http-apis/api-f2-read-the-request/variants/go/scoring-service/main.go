package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"strings"
)

type match struct {
	ID     string `json:"id"`
	Status string `json:"status"`
	Balls  []any  `json:"balls"`
}

type store struct {
	Matches map[string]*match `json:"matches"`
}

func loadStore(path string) (*store, error) {
	b, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	var s store
	if err := json.Unmarshal(b, &s); err != nil {
		return nil, err
	}
	return &s, nil
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	raw, _ := json.Marshal(body)
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_, _ = w.Write(raw)
}

func main() {
	port := os.Getenv("SCORING_PORT")
	if port == "" {
		port = "8080"
	}
	storePath := os.Getenv("STORE_PATH")
	if storePath == "" {
		storePath = "data/store.json"
	}

	http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			w.WriteHeader(http.StatusMethodNotAllowed)
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"ok": true})
	})

	http.HandleFunc("/matches/", func(w http.ResponseWriter, r *http.Request) {
		// TODO(api-f2): parse /matches/{id}; GET → 200/404; POST on /matches/{id} → 405
		_ = strings.TrimPrefix
		_ = loadStore
		_ = storePath
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "routing not implemented"})
	})

	addr := "127.0.0.1:" + port
	fmt.Printf("scoring-service listening on %s\n", addr)
	if err := http.ListenAndServe(addr, nil); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
