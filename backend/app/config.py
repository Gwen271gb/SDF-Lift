from __future__ import annotations

import logging
import os
from dataclasses import dataclass, field

DEFAULT_DATABASE_URL = "sqlite:///./data/sdf_lift.db"

_FORBIDDEN_INVITES = {"", "change-me", "changeme"}
_PLACEHOLDER_SECRET_MARKERS = (
    "change-me",
    "changeme",
    "replace-me",
    "replaceme",
    "placeholder",
    "your-secret",
    "your_secret",
)


class ConfigError(RuntimeError):
    pass


def _parse_positive_int(name: str, default: int) -> int:
    raw = os.environ.get(name, "").strip()
    if not raw:
        return default
    try:
        value = int(raw)
    except ValueError as exc:
        raise ConfigError(f"{name} must be an integer") from exc
    if value < 1:
        raise ConfigError(f"{name} must be >= 1")
    return value


def _is_placeholder_secret(secret: str) -> bool:
    low = secret.lower()
    if any(marker in low for marker in _PLACEHOLDER_SECRET_MARKERS):
        return True
    if len(set(secret)) < 4:
        return True
    return False


@dataclass(frozen=True)
class Settings:
    jwt_secret: str
    # Shared secret required to sign in or create an account (SERVER_KEY, legacy name INVITE_CODE).
    # Changing it invalidates every issued token.
    server_key: str
    database_url: str = DEFAULT_DATABASE_URL
    cors_origins: list[str] = field(default_factory=list)
    token_ttl_seconds: int = 30 * 24 * 3600
    max_doc_bytes: int = 256 * 1024
    max_batch_docs: int = 500
    # Largest request body (sync batches from the app stay under ~8 MB).
    max_body_bytes: int = 32 * 1024 * 1024
    # Everything but an authenticated sync batch (the largest other body is a profile picture).
    max_small_body_bytes: int = 512 * 1024
    # Registration closes past this many accounts (a leaked server key must not fill the disk).
    max_users: int = 100
    enable_docs: bool = False
    rate_limit_enabled: bool = True
    rate_limit_per_minute: int = 5
    rate_limit_per_hour: int = 30

    @classmethod
    def from_env(cls) -> "Settings":
        secret = os.environ.get("JWT_SECRET", "").strip()
        server_key = (os.environ.get("SERVER_KEY", "").strip() or os.environ.get("INVITE_CODE", "").strip())
        if len(secret) < 32:
            raise ConfigError("JWT_SECRET env var is required (at least 32 chars)")
        if _is_placeholder_secret(secret):
            raise ConfigError("JWT_SECRET must not be an obvious placeholder")
        if server_key.lower() in _FORBIDDEN_INVITES:
            raise ConfigError("SERVER_KEY env var is required and must not be 'change-me'")
        if len(server_key) < 16:
            # Not refused (it would break existing servers on update), but easy to guess.
            logging.getLogger(__name__).warning(
                "SERVER_KEY is shorter than 16 characters: use a longer random key"
            )
        origins = [o.strip() for o in os.environ.get("CORS_ORIGINS", "").split(",") if o.strip()]
        enable_docs = os.environ.get("ENABLE_DOCS", "").strip().lower() == "true"
        rate_limit_enabled = (
            os.environ.get("RATE_LIMIT_ENABLED", "true").strip().lower() not in {"0", "false", "no", "off"}
        )
        return cls(
            jwt_secret=secret,
            server_key=server_key,
            database_url=os.environ.get("DATABASE_URL", "").strip() or DEFAULT_DATABASE_URL,
            cors_origins=origins,
            max_users=_parse_positive_int("MAX_USERS", 100),
            enable_docs=enable_docs,
            rate_limit_enabled=rate_limit_enabled,
            rate_limit_per_minute=_parse_positive_int("RATE_LIMIT_PER_MINUTE", 5),
            rate_limit_per_hour=_parse_positive_int("RATE_LIMIT_PER_HOUR", 30),
        )
