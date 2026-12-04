import os
import psycopg2
from psycopg2.extensions import ISOLATION_LEVEL_AUTOCOMMIT

def _params(dbname: str):
    return dict(
        host=os.environ.get("PGHOST", "/tmp"),
        port=int(os.environ.get("PGPORT", "5432")),
        dbname=dbname,
        user=os.environ.get("PGUSER", "learner"),
    )

def connect_admin():
    """Connect to the maintenance database on the team Postgres server."""
    # TODO: open a connection to database "postgres" using PGHOST/PGPORT/PGUSER
    raise NotImplementedError("connect_admin")

def connect():
    """Connect to the application database (PGDATABASE, default yards)."""
    # TODO: open a connection to PGDATABASE (yards)
    raise NotImplementedError("connect")

def ensure_app_database():
    """Create PGDATABASE on the server if missing. Must use autocommit on admin conn."""
    dbname = os.environ.get("PGDATABASE", "yards")
    # TODO:
    # 1. connect_admin()
    # 2. SET isolation level AUTOCOMMIT
    # 3. CREATE DATABASE if not exists (query pg_database first)
    raise NotImplementedError("ensure_app_database")
