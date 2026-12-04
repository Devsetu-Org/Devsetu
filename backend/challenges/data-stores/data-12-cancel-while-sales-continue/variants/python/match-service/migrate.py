from pathlib import Path
import db


def migrate():
    migrations = Path(__file__).resolve().parent / "migrations"
    conn = db.connect()
    conn.autocommit = True
    try:
        with conn.cursor() as cur:
            cur.execute(
                "CREATE TABLE IF NOT EXISTS schema_migrations ("
                "filename TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())"
            )
            for path in sorted(migrations.glob("*.up.sql")):
                cur.execute("SELECT 1 FROM schema_migrations WHERE filename=%s", (path.name,))
                if cur.fetchone():
                    continue
                sql = path.read_text()
                cur.execute(sql)
                cur.execute("INSERT INTO schema_migrations(filename) VALUES (%s)", (path.name,))
    finally:
        conn.close()
