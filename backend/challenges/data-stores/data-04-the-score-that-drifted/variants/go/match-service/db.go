package main

import (
	"database/sql"
	"fmt"
	"os"

	_ "github.com/lib/pq"
)

func connect() (*sql.DB, error) {
	host := env("PGHOST", "/tmp")
	port := env("PGPORT", "5432")
	dbname := env("PGDATABASE", "yards")
	user := env("PGUSER", "learner")
	dsn := fmt.Sprintf("host=%s port=%s dbname=%s user=%s sslmode=disable", host, port, dbname, user)
	return sql.Open("postgres", dsn)
}

func env(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}
