from pathlib import Path
import db

def migrate(conn=None):
    own = conn is None
    if own:
        conn = db.connect()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS schema_migrations (
                  version TEXT PRIMARY KEY,
                  applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
                )
                """
            )
            mig_dir = Path(__file__).resolve().parent / "migrations"
            for path in sorted(mig_dir.glob("*.up.sql")):
                version = path.name
                cur.execute("SELECT 1 FROM schema_migrations WHERE version=%s", (version,))
                if cur.fetchone():
                    continue
                sql = path.read_text()
                if sql.strip():
                    cur.execute(sql)
                cur.execute("INSERT INTO schema_migrations(version) VALUES (%s)", (version,))
            conn.commit()
    finally:
        if own:
            conn.close()

if __name__ == "__main__":
    migrate()
    print("migrate ok")
