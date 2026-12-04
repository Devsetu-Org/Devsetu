package main

import (
	"database/sql"
	"fmt"
	"os"

	_ "github.com/lib/pq"
)

func env(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

func dsn(dbname string) string {
	return fmt.Sprintf(
		"host=%s port=%s dbname=%s user=%s sslmode=disable",
		env("PGHOST", "/tmp"),
		env("PGPORT", "5432"),
		dbname,
		env("PGUSER", "learner"),
	)
}

func connectAdmin() (*sql.DB, error) {
	// TODO: open postgres maintenance DB
	return nil, fmt.Errorf("connectAdmin not implemented")
}

func connect() (*sql.DB, error) {
	// TODO: open PGDATABASE (yards)
	return nil, fmt.Errorf("connect not implemented")
}

func ensureAppDatabase() error {
	// TODO: CREATE DATABASE yards if missing (autocommit / simple protocol)
	return fmt.Errorf("ensureAppDatabase not implemented")
}
