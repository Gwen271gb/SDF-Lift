from __future__ import annotations

import hashlib
import hmac
import time
from dataclasses import dataclass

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


def keys_match(given: str | None, expected: str) -> bool:
    return given is not None and hmac.compare_digest(given.encode(), expected.encode())


def server_key_fingerprint(server_key: str, jwt_secret: str) -> str:
    """Short keyed hash of the server key, embedded in tokens (never the key itself).

    Changing SERVER_KEY changes the fingerprint, so every previously issued token is refused.
    """
    return hmac.new(jwt_secret.encode(), b"server-key:" + server_key.encode(), hashlib.sha256).hexdigest()[:16]


@dataclass(frozen=True)
class TokenClaims:
    user_id: int
    token_version: int
    key_fingerprint: str


def create_token(
    user_id: int, secret: str, ttl_seconds: int, token_version: int = 0, key_fingerprint: str = ""
) -> str:
    now = int(time.time())
    return jwt.encode(
        {"sub": str(user_id), "tv": int(token_version), "kh": key_fingerprint, "iat": now, "exp": now + ttl_seconds},
        secret,
        algorithm=ALGORITHM,
    )


def decode_token(token: str, secret: str) -> TokenClaims | None:
    try:
        payload = jwt.decode(
            token,
            secret,
            algorithms=[ALGORITHM],
            options={"require": ["exp", "sub", "tv"]},
        )
        return TokenClaims(int(payload["sub"]), int(payload["tv"]), str(payload.get("kh", "")))
    except (jwt.PyJWTError, ValueError, TypeError, KeyError):
        return None
