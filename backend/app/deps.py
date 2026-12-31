from __future__ import annotations

import hmac
import time
from typing import Annotated

from fastapi import Depends, Header, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .activity import ActivityCache
from .config import Settings
from .db import get_db
from .models import User
from .rate_limit import SlidingWindowRateLimiter, extract_client_ip, rate_limit_key
from .security import decode_admin_token, decode_token, keys_match

bearer = HTTPBearer(auto_error=False)


def get_settings(request: Request) -> Settings:
    return request.app.state.settings


def too_many_attempts(retry_after: int) -> HTTPException:
    return HTTPException(
        status.HTTP_429_TOO_MANY_REQUESTS,
        "Too many attempts. Please try again later.",
        headers={"Retry-After": str(retry_after)},
    )


def get_account_limiter(request: Request) -> SlidingWindowRateLimiter:
    return request.app.state.account_limiter


def get_activity(request: Request) -> ActivityCache:
    return request.app.state.activity


def rate_limit_auth(request: Request) -> None:
    limiter: SlidingWindowRateLimiter = request.app.state.rate_limiter
    retry_after = limiter.check(rate_limit_key(extract_client_ip(request)))
    if retry_after is not None:
        raise too_many_attempts(retry_after)


SERVER_KEY_HEADER = "X-Server-Key"
ADMIN_TOKEN_HEADER = "X-Admin-Token"
# Error details the app relies on.
SERVER_KEY_CHANGED = "server_key_changed"
ACCOUNT_DISABLED = "account_disabled"
ADMIN_REQUIRED = "admin_required"
ADMIN_UNLOCK_REQUIRED = "admin_unlock_required"

# last_seen_at is written at most this often (ms) to keep reads cheap.
_LAST_SEEN_EVERY_MS = 5 * 60 * 1000


def get_key_fingerprint(request: Request) -> str:
    return request.app.state.key_fingerprint


def get_server_key(request: Request) -> str:
    """Key in effect: SERVER_KEY, or the one set from the admin panel (see serverkey.py)."""
    return request.app.state.server_key


def require_server_key(
    server_key: Annotated[str, Depends(get_server_key)],
    key: Annotated[str | None, Header(alias=SERVER_KEY_HEADER)] = None,
) -> None:
    if not keys_match(key, server_key):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Invalid server key")


def _unauthorized(detail: str = "Not authenticated") -> HTTPException:
    return HTTPException(status.HTTP_401_UNAUTHORIZED, detail, headers={"WWW-Authenticate": "Bearer"})


def current_user(
    creds: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
    settings: Annotated[Settings, Depends(get_settings)],
    fingerprint: Annotated[str, Depends(get_key_fingerprint)],
    db: Annotated[Session, Depends(get_db)],
) -> User:
    if creds is None:
        raise _unauthorized()
    claims = decode_token(creds.credentials, settings.jwt_secret)
    if claims is None:
        raise _unauthorized()
    if not hmac.compare_digest(claims.key_fingerprint, fingerprint):
        raise _unauthorized(SERVER_KEY_CHANGED)
    user = db.get(User, claims.user_id)
    if user is None or user.token_version != claims.token_version:
        raise _unauthorized()
    if user.disabled:
        raise _unauthorized(ACCOUNT_DISABLED)
    now = int(time.time() * 1000)
    if user.last_seen_at is None or now - user.last_seen_at > _LAST_SEEN_EVERY_MS:
        user.last_seen_at = now
        db.commit()
    return user


def current_admin(user: Annotated[User, Depends(current_user)]) -> User:
    """Admin role read from the database on every request (never from the token)."""
    if not user.is_admin:
        raise HTTPException(status.HTTP_403_FORBIDDEN, ADMIN_REQUIRED)
    return user


def unlocked_admin(
    admin: Annotated[User, Depends(current_admin)],
    settings: Annotated[Settings, Depends(get_settings)],
    fingerprint: Annotated[str, Depends(get_key_fingerprint)],
    token: Annotated[str | None, Header(alias=ADMIN_TOKEN_HEADER)] = None,
) -> User:
    """Admin who typed their password again in the last 10 minutes (POST /api/admin/unlock)."""
    claims = decode_admin_token(token, settings.jwt_secret) if token else None
    if (
        claims is None
        or claims.user_id != admin.id
        or claims.token_version != admin.token_version
        or not hmac.compare_digest(claims.key_fingerprint, fingerprint)
    ):
        raise HTTPException(status.HTTP_403_FORBIDDEN, ADMIN_UNLOCK_REQUIRED)
    return admin
