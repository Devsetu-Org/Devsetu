// TaskBuddy server — shared lists for the website.
package main

import (
	"fmt"
	"net/http"
	"os"
)

func main() {
	port := os.Getenv("TASKBUDDY_PORT")
	if port == "" {
		port = "8080"
	}
	mux := http.NewServeMux()
	// TODO: add a GET /health handler
	_ = mux

	// TODO: start listening on loopback
	fmt.Fprintln(os.Stderr, "not listening yet")
	os.Exit(1)
}
