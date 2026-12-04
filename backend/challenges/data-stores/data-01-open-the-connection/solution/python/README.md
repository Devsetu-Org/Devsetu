# Solution — Open the Connection

1. `connect_admin()` → database `postgres` with PGHOST/PGPORT/PGUSER.
2. `ensure_app_database()` → autocommit, `CREATE DATABASE yards` if missing.
3. `connect()` → `PGDATABASE` (yards).
4. Migration creates `app_meta` and inserts `(1, 'match-service')`.
5. `ping()` uses a cursor: `SELECT service FROM app_meta WHERE id = 1`.
