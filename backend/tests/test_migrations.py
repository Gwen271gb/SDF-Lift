"""Migrations must keep the data: run them on a database that already has workouts."""
import sqlite3
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config

BACKEND = Path(__file__).resolve().parent.parent


def _alembic(monkeypatch, db: Path) -> Config:
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db}")
    cfg = Config(str(BACKEND / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND / "alembic"))
    return cfg


def _add_user_with_workout(db: Path) -> None:
    c = sqlite3.connect(db)
    cols = {r[1] for r in c.execute("PRAGMA table_info(users)")}
    values = {"id": 1, "username": "alice", "password_hash": "x", "created_at": 0,
              "share_with_friends": 1, "token_version": 0}
    names = [k for k in values if k in cols]
    c.execute(f"INSERT INTO users ({', '.join(names)}) VALUES ({', '.join('?' * len(names))})",
              [values[k] for k in names])
    c.execute("INSERT INTO docs (user_id, kind, id, updated_at, synced_at, deleted, data) "
              "VALUES (1, 'workout_log', 'w1', 1, 1, 0, '{}')")
    c.commit()
    c.close()


@pytest.mark.parametrize("start", ["0001", "0002", "0003"])
def test_upgrade_keeps_workouts(tmp_path, monkeypatch, start):
    db = tmp_path / "m.db"
    cfg = _alembic(monkeypatch, db)
    command.upgrade(cfg, start)
    _add_user_with_workout(db)

    command.upgrade(cfg, "head")

    c = sqlite3.connect(db)
    assert c.execute("SELECT count(*) FROM users").fetchone()[0] == 1
    assert c.execute("SELECT id FROM docs").fetchall() == [("w1",)]
    assert c.execute("PRAGMA foreign_key_check").fetchall() == []
    c.close()
