// 22 Yards scorecard-service.
package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"strings"
)

var scorecards = map[string]map[string]any{
	"m_local_t20": {
		"match_id": "m_local_t20",
		"home":     "Chennai Corps",
		"away":     "Bay XI",
		"runs":     142,
		"wickets":  3,
		"overs":    "14.3",
	},
}

func sendJSON(w http.ResponseWriter, status int, body any, headers map[string]string) {
	raw, _ := json.Marshal(body)
	w.Header().Set("Content-Type", "application/json")
	for k, v := range headers {
		w.Header().Set(k, v)
	}
	w.WriteHeader(status)
	if body != nil {
		_, _ = w.Write(raw)
	}
}

func corsHeaders() map[string]string {
	// Broken on purpose: wildcard + credentials.
	return map[string]string{
		"Access-Control-Allow-Origin":      "*",
		"Access-Control-Allow-Credentials": "true",
		"Access-Control-Allow-Methods":     "GET, POST, OPTIONS",
		"Access-Control-Allow-Headers":     "Content-Type, Authorization",
	}
}

func main() {
	port := os.Getenv("SCORECARD_PORT")
	if port == "" {
		port = os.Getenv("SCORING_PORT")
	}
	if port == "" {
		port = "8080"
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		sendJSON(w, http.StatusOK, map[string]any{"ok": true}, nil)
	})
	mux.HandleFunc("/scorecard/", func(w http.ResponseWriter, r *http.Request) {
		id := strings.Trim(strings.TrimPrefix(r.URL.Path, "/scorecard/"), "/")
		if id == "" || strings.Contains(id, "/") {
			sendJSON(w, http.StatusNotFound, map[string]any{"error": "missing"}, nil)
			return
		}
		switch r.Method {
		case http.MethodOptions:
			sendJSON(w, http.StatusNoContent, nil, corsHeaders())
		case http.MethodGet:
			card, ok := scorecards[id]
			if !ok {
				sendJSON(w, http.StatusNotFound, map[string]any{"error": "missing"}, corsHeaders())
				return
			}
			sendJSON(w, http.StatusOK, card, corsHeaders())
		default:
			sendJSON(w, http.StatusMethodNotAllowed, map[string]any{"error": "method"}, nil)
		}
	})

	addr := "127.0.0.1:" + port
	fmt.Printf("scorecard-service listening on %s\n", addr)
	if err := http.ListenAndServe(addr, mux); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
