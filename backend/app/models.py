from __future__ import annotations

from sqlalchemy import JSON, true as sa_true, BigInteger, Boolean, ForeignKey, Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[int] = mapped_column(BigInteger)
    display_name: Mapped[str | None] = mapped_column(String(48), nullable=True)
    share_with_friends: Mapped[bool] = mapped_column(Boolean, default=True, server_default=sa_true())
    token_version: Mapped[int] = mapped_column(Integer, default=0, server_default="0", nullable=False)


class Doc(Base):
    """Per-user JSON document keyed by (user_id, kind, id)."""

    __tablename__ = "docs"
    __table_args__ = (Index("ix_docs_user_synced", "user_id", "synced_at"),)

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    kind: Mapped[str] = mapped_column(String(32), primary_key=True)
    id: Mapped[str] = mapped_column(String(128), primary_key=True)
    updated_at: Mapped[int] = mapped_column(BigInteger)  # client ms timestamp (LWW)
    synced_at: Mapped[int] = mapped_column(BigInteger)  # server ms timestamp (sync cursor)
    deleted: Mapped[bool] = mapped_column(Boolean, default=False)
    data: Mapped[dict | None] = mapped_column(JSON, nullable=True)