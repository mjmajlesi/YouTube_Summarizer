"""Tiny SQLite KV cache (stdlib). Personal tool: no Redis/Postgres needed."""
import json
import os
import sqlite3

os.environ.setdefault("CACHE_DB", os.path.join(os.path.dirname(__file__), "cache.db"))


def _conn():
    conn = sqlite3.connect(os.environ["CACHE_DB"])
    conn.execute("CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT)")
    return conn


def get(key: str):
    with _conn() as conn:
        row = conn.execute("SELECT v FROM kv WHERE k = ?", (key,)).fetchone()
    return json.loads(row[0]) if row else None


def set(key: str, value) -> None:
    with _conn() as conn:
        conn.execute(
            "INSERT OR REPLACE INTO kv (k, v) VALUES (?, ?)",
            (key, json.dumps(value, ensure_ascii=False)),
        )


def transcript_key(video_id: str) -> str:
    return f"transcript:{video_id}:v1"


def notes_key(video_id: str, lang: str, style: str, model: str, version: str, visual: bool = False) -> str:
    return f"notes:{video_id}:{lang}:{style}:{model}:{version}" + (":visual" if visual else "")
