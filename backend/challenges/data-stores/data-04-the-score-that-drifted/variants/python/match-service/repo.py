import psycopg2
import db

class Conflict(Exception):
    pass

class Validation(Exception):
    pass

def record_ball(innings_id: str, ball_id: str, over_num: int, ball_num: int, runs: int, is_legal: bool = True):
    if runs < 0 or runs > 6:
        raise Validation("runs out of range")
    conn = db.connect()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO balls(id, innings_id, over_num, ball_num, runs, is_wicket, is_legal)
                VALUES (%s,%s,%s,%s,%s,false,%s)
                """,
                (ball_id, innings_id, over_num, ball_num, runs, is_legal),
            )
            # TODO: keep innings.total_runs honest in this same transaction
        conn.commit()
    except psycopg2.Error as e:
        conn.rollback()
        if getattr(e, "pgcode", None) == "23505":
            raise Conflict(str(e)) from e
        raise
    finally:
        conn.close()

def innings_total(innings_id: str) -> int:
    conn = db.connect()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT total_runs FROM innings WHERE id=%s", (innings_id,))
            row = cur.fetchone()
            return int(row[0]) if row else -1
    finally:
        conn.close()
