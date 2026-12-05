from __future__ import annotations

import hmac
from typing import Annotated

from fastapi import Depends, Header, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .config import Settings
from .db import get_db
from .models import User
from .rate_limit import SlidingWindowRateLimiter, extract_client_ip
from .security import decode_token, keys_match

bearer = HTTPBearer(auto_error=False)


def get_settings(request: Request) -> Settings:
    return request.app.state.settings


def rate_limit_auth(request: Request) -> None:
    limiter: SlidingWindowRateLimiter = request.app.state.rate_limiter
    retry_after = limiter.check(extract_client_ip(request))
    if retry_after is not None:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Too many attempts. Please try again later.",
            headers={"Retry-After": str(retry_after)},
        )


SERVER_KEY_HEADER = "X-Server-Key"
# Error detail the app relies on to send the user back to the "server key" step.
SERVER_KEY_CHANGED = "server_key_changed"


def get_key_fingerprint(request: Request) -> str:
    return request.app.state.key_fingerprint


def require_server_key(
    settings: Annotated[Settings, Depends(get_settings)],
    key: Annotated[str | None, Header(alias=SERVER_KEY_HEADER)] = None,
) -> None:
    if not keys_match(key, settings.server_key):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Invalid server key")


def current_user(
    creds: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
    settings: Annotated[Settings, Depends(get_settings)],
    fingerprint: Annotated[str, Depends(get_key_fingerprint)],
    db: Annotated[Session, Depends(get_db)],
) -> User:
    unauthorized = HTTPException(
        status.HTTP_401_UNAUTHORIZED, "Not authenticated", headers={"WWW-Authenticate": "Bearer"}
    )
    if creds is None:
        raise unauthorized
    claims = decode_token(creds.credentials, settings.jwt_secret)
    if claims is None:
        raise unauthorized
    if not hmac.compare_digest(claims.key_fingerprint, fingerprint):
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED, SERVER_KEY_CHANGED, headers={"WWW-Authenticate": "Bearer"}
        )
    user = db.get(User, claims.user_id)
    if user is None or user.token_version != claims.token_version:
        raise unauthorized
    return user