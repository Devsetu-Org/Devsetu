import os
import psycopg2
from psycopg2.pool import ThreadedConnectionPool

PGHOST = os.environ.get("PGHOST", "/tmp")
PGPORT = int(os.environ.get("PGPORT", "5432"))
PGUSER = os.environ.get("PGUSER", "learner")
PGDATABASE = os.environ.get("PGDATABASE", "showspot")

_pool = None


def pool():
    global _pool
    if _pool is None:
        # Intentionally small by default — data-08 must raise / add timeout.
        minconn = int(os.environ.get("PG_POOL_MIN", "1"))
        maxconn = int(os.environ.get("PG_POOL_MAX", "2"))
        _pool = ThreadedConnectionPool(
            minconn,
            maxconn,
            host=PGHOST,
            port=PGPORT,
            user=PGUSER,
            dbname=PGDATABASE,
        )
    return _pool


def connect():
    return psycopg2.connect(host=PGHOST, port=PGPORT, user=PGUSER, dbname=PGDATABASE)


def get_conn():
    """Checkout from pool. data-08: add timeout / fail fast when exhausted."""
    try:
        return pool().getconn()
    except Exception as e:
        raise RuntimeError(f"pool_exhausted:{e}") from e


def put_conn(conn, close=False):
    if conn is None:
        return
    pool().putconn(conn, close=close)
