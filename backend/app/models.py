from __future__ import annotations

from sqlalchemy import JSON, true as sa_true, false as sa_false, BigInteger, Boolean, ForeignKey, Index, Integer, LargeBinary, String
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
    # Admin role: only granted on the server itself (python -m app.cli make-admin), never by the API.
    is_admin: Mapped[bool] = mapped_column(Boolean, default=False, server_default=sa_false(), nullable=False)
    # Suspended by an admin: cannot sign in, existing sessions are refused, data is kept.
    disabled: Mapped[bool] = mapped_column(Boolean, default=False, server_default=sa_false(), nullable=False)
    # Last authenticated request (ms), refreshed at most every few minutes.
    last_seen_at: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    # Server time (ms) of the profile picture, None without one: its version, given in the
    # user payloads so the apps know when to fetch it again. The image is in `avatars`.
    avatar_updated_at: Mapped[int | None] = mapped_column(BigInteger, nullable=True)


class Avatar(Base):
    """Profile picture of a user (small image resized by the app), one per user."""

    __tablename__ = "avatars"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    mime: Mapped[str] = mapped_column(String(16))
    data: Mapped[bytes] = mapped_column(LargeBinary)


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


class AdminLog(Base):
    """Audit trail of admin actions (kept when the admin or the target account is deleted),
    one week long (admin.prune_admin_log)."""

    __tablename__ = "admin_log"

    id: Mapped[int] = mapped_column(primary_key=True)
    at: Mapped[int] = mapped_column(BigInteger, index=True)
    admin_username: Mapped[str] = mapped_column(String(32))
    action: Mapped[str] = mapped_column(String(32))
    target: Mapped[str | None] = mapped_column(String(64), nullable=True)
    ip: Mapped[str | None] = mapped_column(String(64), nullable=True)


class ServerSetting(Base):
    """Server-wide values changed at runtime (e.g. the server key set from the admin panel)."""

    __tablename__ = "server_settings"

    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    value: Mapped[str] = mapped_column(String(512))
