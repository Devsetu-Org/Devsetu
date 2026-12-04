package main

import (
	"database/sql"
	"errors"
	"net/http"
	"os"
	"encoding/json"
	"strconv"
	"strings"

	"github.com/lib/pq"
)

var errConflict = errors.New("conflict")
var errValidation = errors.New("validation")

func recordBall(db *sql.DB, inningsID, ballID string, overNum, ballNum, runs int, isLegal bool) error {
	if runs < 0 || runs > 6 {
		return errValidation
	}
	tx, err := db.Begin()
	if err != nil {
		return err
	}
	if _, err := tx.Exec(`INSERT INTO balls(id, innings_id, over_num, ball_num, runs, is_wicket, is_legal)
		VALUES ($1,$2,$3,$4,$5,false,$6)`, ballID, inningsID, overNum, ballNum, runs, isLegal); err != nil {
		_ = tx.Rollback()
		if pqErr, ok := err.(*pq.Error); ok && pqErr.Code == "23505" {
			return errConflict
		}
		return err
	}
		if _, err := tx.Exec(`UPDATE innings SET total_runs = total_runs + $1 WHERE id=$2`, runs, inningsID); err != nil {
			_ = tx.Rollback()
			return err
		}
	if err := tx.Commit(); err != nil {
		return err
	}
	return nil
}

func inningsTotal(db *sql.DB, inningsID string) (int, error) {
	var total int
	err := db.QueryRow(`SELECT total_runs FROM innings WHERE id=$1`, inningsID).Scan(&total)
	return total, err
}

func main() {
	db, err := connect()
	if err != nil {
		panic(err)
	}
	defer db.Close()
	if err := migrate(db); err != nil {
		panic(err)
	}
	port := env("MATCH_PORT", env("PORT", "8080"))
	mux := http.NewServeMux()
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"ok":true}`))
	})
	mux.HandleFunc("/innings/", func(w http.ResponseWriter, r *http.Request) {
		path := strings.TrimPrefix(r.URL.Path, "/innings/")
		if strings.HasSuffix(path, "/total") && r.Method == http.MethodGet {
			iid := strings.TrimSuffix(path, "/total")
			iid = strings.TrimSuffix(iid, "/")
			total, err := inningsTotal(db, iid)
			if err != nil {
				http.Error(w, `{"error":"server"}`, 500)
				return
			}
			w.Header().Set("Content-Type", "application/json")
			_ = json.NewEncoder(w).Encode(map[string]any{"innings_id": iid, "total_runs": total})
			return
		}
		if strings.HasSuffix(path, "/balls") && r.Method == http.MethodPost {
			iid := strings.TrimSuffix(path, "/balls")
			iid = strings.TrimSuffix(iid, "/")
			var body map[string]any
			if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
				http.Error(w, `{"error":"bad_json"}`, 400)
				return
			}
			ballID, _ := body["id"].(string)
			if ballID == "" {
				ballID, _ = body["ball_id"].(string)
			}
			overNum := intFrom(body["over_num"])
			ballNum := intFrom(body["ball_num"])
			runs := intFrom(body["runs"])
			isLegal := true
			if v, ok := body["is_legal"].(bool); ok {
				isLegal = v
			}
			err := recordBall(db, iid, ballID, overNum, ballNum, runs, isLegal)
			if errors.Is(err, errValidation) {
				http.Error(w, `{"error":"validation"}`, 422)
				return
			}
			if errors.Is(err, errConflict) {
				http.Error(w, `{"error":"conflict"}`, 409)
				return
			}
			if err != nil {
				http.Error(w, `{"error":"server"}`, 500)
				return
			}
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(201)
			_, _ = w.Write([]byte(`{"ok":true}`))
			return
		}
		http.NotFound(w, r)
	})
	_ = http.ListenAndServe(":"+port, mux)
}

func intFrom(v any) int {
	switch t := v.(type) {
	case float64:
		return int(t)
	case int:
		return t
	case string:
		n, _ := strconv.Atoi(t)
		return n
	default:
		return 0
	}
}
