"""Server key in effect: the SERVER_KEY env var, or the one set from the admin panel.

A key set from the panel is stored in the database together with a fingerprint of the env key
at that time. It stays in effect while the env key is unchanged; editing SERVER_KEY in .env
later wins again (the operator's newer choice), so the .env file always keeps the last word.
"""
from __future__ import annotations

import hashlib
import hmac
import logging

from fastapi import FastAPI
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from .config import Settings
from .models import ServerSetting
from .security import server_key_fingerprint

OVERRIDE = "server_key"
ENV_FINGERPRINT = "server_key_env_fp"
MIN_KEY_LENGTH = 16


def _env_fingerprint(settings: Settings) -> str:
    return hmac.new(
        settings.jwt_secret.encode(), b"env-server-key:" + settings.server_key.encode(), hashlib.sha256
    ).hexdigest()


def resolve_server_key(db: Session, settings: Settings) -> str:
    override = db.get(ServerSetting, OVERRIDE)
    env_fp = db.get(ServerSetting, ENV_FINGERPRINT)
    if override is None or env_fp is None:
        return settings.server_key
    if not hmac.compare_digest(env_fp.value, _env_fingerprint(settings)):
        return settings.server_key
    return override.value


def store_server_key(db: Session, settings: Settings, new_key: str) -> None:
    for key, value in ((OVERRIDE, new_key), (ENV_FINGERPRINT, _env_fingerprint(settings))):
        row = db.get(ServerSetting, key)
        if row is None:
            db.add(ServerSetting(key=key, value=value))
        else:
            row.value = value


def clear_server_key(db: Session) -> bool:
    found = False
    for key in (OVERRIDE, ENV_FINGERPRINT):
        row = db.get(ServerSetting, key)
        if row is not None:
            db.delete(row)
            found = True
    return found


def apply_server_key(app: FastAPI, key: str) -> None:
    settings: Settings = app.state.settings
    app.state.server_key = key
    app.state.key_fingerprint = server_key_fingerprint(key, settings.jwt_secret)


def load_server_key(app: FastAPI) -> None:
    """At startup: use the key stored by the admin panel if it still applies."""
    settings: Settings = app.state.settings
    key = settings.server_key
    try:
        with app.state.session_factory() as db:
            key = resolve_server_key(db, settings)
    except SQLAlchemyError:
        # Tables not created yet (first start before migrations, tests): env key.
        logging.getLogger(__name__).debug("server_settings not available, using SERVER_KEY")
    apply_server_key(app, key)
