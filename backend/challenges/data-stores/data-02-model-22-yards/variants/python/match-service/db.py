import os
import psycopg2

def connect():
    return psycopg2.connect(
        host=os.environ.get("PGHOST", "/tmp"),
        port=int(os.environ.get("PGPORT", "5432")),
        dbname=os.environ.get("PGDATABASE", "yards"),
        user=os.environ.get("PGUSER", "learner"),
    )
