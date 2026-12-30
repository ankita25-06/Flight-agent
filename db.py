"""Price history. Postgres when DATABASE_URL is set, otherwise a local SQLite file."""
import os
import sqlite3
import time
from contextlib import contextmanager
from datetime import datetime, timezone

DATABASE_URL = os.environ.get("DATABASE_URL", "")
# /tmp is Vercel's writable folder, but it is wiped: set DATABASE_URL there.
SQLITE_PATH = "/tmp/price_history.db" if os.environ.get("VERCEL") else "price_history.db"
_ready = False


@contextmanager
def _connect():
    """One short-lived connection per operation: commit on success, always close."""
    if DATABASE_URL:
        import psycopg
        conn = psycopg.connect(DATABASE_URL, connect_timeout=10)
    else:
        conn = sqlite3.connect(SQLITE_PATH)
    try:
        _setup(conn)
        yield conn
        conn.commit()
    finally:
        conn.close()


def _setup(conn):
    global _ready
    if _ready:
        return
    conn.execute("CREATE TABLE IF NOT EXISTS prices (route TEXT, price DOUBLE PRECISION, "
                 "currency TEXT, seen_at TEXT, cabin TEXT, adults INTEGER)")
    if not DATABASE_URL:  # older local files lack the last two columns
        cols = {row[1] for row in conn.execute("PRAGMA table_info(prices)")}
        for name, kind in (("cabin", "TEXT"), ("adults", "INTEGER")):
            if name not in cols:
                conn.execute(f"ALTER TABLE prices ADD COLUMN {name} {kind}")
    conn.execute("CREATE TABLE IF NOT EXISTS chat_hits (uid TEXT, at DOUBLE PRECISION)")
    conn.commit()
    _ready = True


def _sql(query):
    return query.replace("?", "%s") if DATABASE_URL else query


def save_price(route, price, currency, cabin, adults):
    with _connect() as conn:
        conn.execute(_sql("INSERT INTO prices (route, price, currency, seen_at, cabin, adults) "
                          "VALUES (?,?,?,?,?,?)"),
                     (route, price, currency, datetime.now(timezone.utc).isoformat(), cabin, adults))


def price_history(route, currency, cabin, adults):
    with _connect() as conn:
        rows = conn.execute(_sql("SELECT price FROM prices WHERE route=? AND currency=? "
                                 "AND cabin=? AND adults=?"), (route, currency, cabin, adults))
        return [row[0] for row in rows.fetchall()]


def allow_hit(uid, limit, window):
    """Record a request and return True, or return False if the user is over the limit.
    Kept in the database so that every server instance shares the same count."""
    now = time.time()
    with _connect() as conn:
        # Lock first, so two simultaneous requests can't both take the last slot.
        if DATABASE_URL:
            conn.execute("SELECT pg_advisory_xact_lock(hashtext(%s))", (uid,))
        else:
            conn.execute("BEGIN IMMEDIATE")
        conn.execute(_sql("DELETE FROM chat_hits WHERE uid=? AND at<?"), (uid, now - window))
        count = conn.execute(_sql("SELECT COUNT(*) FROM chat_hits WHERE uid=?"), (uid,)).fetchone()[0]
        if count >= limit:
            return False
        conn.execute(_sql("INSERT INTO chat_hits (uid, at) VALUES (?,?)"), (uid, now))
        return True
