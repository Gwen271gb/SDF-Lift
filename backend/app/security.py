from __future__ import annotations

import time

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

_hasher = PasswordHasher()
ALGORITHM = "HS256"


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, hashed: str) -> bool:
    try:
        return _hasher.verify(hashed, password)
    except (VerificationError, InvalidHashError):
        return False


def create_token(user_id: int, secret: str, ttl_seconds: int, token_version: int = 0) -> str:
    now = int(time.time())
    return jwt.encode(
        {"sub": str(user_id), "tv": int(token_version), "iat": now, "exp": now + ttl_seconds},
        secret,
        algorithm=ALGORITHM,
    )


def decode_token(token: str, secret: str) -> tuple[int, int] | None:
    try:
        payload = jwt.decode(
            token,
            secret,
            algorithms=[ALGORITHM],
            options={"require": ["exp", "sub", "tv"]},
        )
        return int(payload["sub"]), int(payload["tv"])
    except (jwt.PyJWTError, ValueError, TypeError, KeyError):
        return None