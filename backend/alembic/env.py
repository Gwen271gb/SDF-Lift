import os

from alembic import context
from sqlalchemy import pool

from app.config import DEFAULT_DATABASE_URL
from app.db import Base, ensure_sqlite_dir, make_engine
from app import models  # noqa: F401  (register tables)

config = context.config
url = os.environ.get("DATABASE_URL", "").strip() or DEFAULT_DATABASE_URL
target_metadata = Base.metadata


def run_migrations_offline() -> None:
    context.configure(url=url, target_metadata=target_metadata, literal_binds=True, render_as_batch=True)
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    ensure_sqlite_dir(url)
    engine = make_engine(url)
    with engine.connect() as connection:
        sqlite = connection.dialect.name == "sqlite"
        if sqlite:
            # Batch migrations rebuild a SQLite table (copy, drop, rename). With foreign
            # keys on, dropping the old `users` table cascades to `docs` and deletes every
            # workout of every account (0002 and 0004 did). Off while migrating; must be
            # set outside a transaction, so before it begins.
            connection.exec_driver_sql("PRAGMA foreign_keys=OFF")
            connection.commit()
        context.configure(connection=connection, target_metadata=target_metadata, render_as_batch=True)
        with context.begin_transaction():
            context.run_migrations()
        if sqlite:
            broken = connection.exec_driver_sql("PRAGMA foreign_key_check").fetchall()
            if broken:
                raise RuntimeError(f"Foreign keys broken by the migration: {broken[:5]}")
    engine.dispose()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()