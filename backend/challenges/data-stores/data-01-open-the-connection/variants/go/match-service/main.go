package main

import (
	"encoding/json"
	"net/http"
)

func main() {
	db, err := migrate()
	if err != nil {
		panic(err)
	}
	defer db.Close()

	port := env("MATCH_PORT", env("PORT", "8080"))
	mux := http.NewServeMux()
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"ok":true}`))
	})
	mux.HandleFunc("/db/ping", func(w http.ResponseWriter, r *http.Request) {
		var service string
		err := db.QueryRow(`SELECT service FROM app_meta WHERE id = 1`).Scan(&service)
		w.Header().Set("Content-Type", "application/json")
		if err != nil {
			w.WriteHeader(500)
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": false, "error": err.Error()})
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "service": service})
	})
	_ = http.ListenAndServe(":"+port, mux)
}
