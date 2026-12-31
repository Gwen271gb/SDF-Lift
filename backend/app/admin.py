"""Admin panel API (/api/admin/*).

- The admin role lives in the database and is granted only on the server itself
  (python -m app.cli make-admin <user>); no endpoint can grant it.
- Every action needs a recent password check: POST /api/admin/unlock returns a 10-minute
  X-Admin-Token. Unlock attempts are rate limited like logins (per IP), and the admin
  password allows 2 wrong tries a minute per account (unlock and server key change).
- The admin log keeps one week.
- Admins see accounts and counts, never the content of other people's workouts.
- Every action is written to the admin log.
"""
from __future__ import annotations

import secrets
import time
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import case, delete, func, select
from sqlalchemy.orm import Session

from .config import Settings
from .db import get_db
from .deps import (
    current_admin,
    get_key_fingerprint,
    get_settings,
    rate_limit_auth,
    unlocked_admin,
)
from .models import AdminLog, Doc, User
from .rate_limit import SlidingWindowRateLimiter, extract_client_ip
from .schemas import (
    AdminDelete,
    AdminDisable,
    AdminLogOut,
    AdminServerKeyIn,
    AdminServerKeyOut,
    AdminTempPassword,
    AdminUnlockIn,
    AdminUnlockOut,
    AdminUserOut,
)
from .security import ADMIN_TOKEN_TTL_SECONDS, create_admin_token, create_token, hash_password, verify_password
from .serverkey import MIN_KEY_LENGTH, apply_server_key, store_server_key

router = APIRouter(prefix="/api/admin")

DB = Annotated[Session, Depends(get_db)]
Cfg = Annotated[Settings, Depends(get_settings)]
Admin = Annotated[User, Depends(unlocked_admin)]


LOG_RETENTION_MS = 7 * 24 * 3600 * 1000


def _now_ms() -> int:
    return int(time.time() * 1000)


def prune_admin_log(db: Session) -> None:
    """The admin log keeps one week (IPs included), then forgets. The caller commits."""
    db.execute(delete(AdminLog).where(AdminLog.at < _now_ms() - LOG_RETENTION_MS))


def _check_admin_password(db: Session, request: Request, admin: User, password: str, action: str) -> None:
    """Password typed again by an admin: 2 wrong tries a minute per account (429 past that).
    Only failures count, so a typo then the right password then an action still go through."""
    limiter: SlidingWindowRateLimiter = request.app.state.admin_password_limiter
    key = f"admin:{admin.id}"
    retry_after = limiter.blocked(key)
    if retry_after is not None:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Too many attempts. Please try again later.",
            headers={"Retry-After": str(retry_after)},
        )
    if not verify_password(password, admin.password_hash):
        limiter.record(key)
        _log(db, request, admin, f"{action}_failed")
        db.commit()
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Wrong password")


def _log(db: Session, request: Request, admin: User, action: str, target: str | None = None) -> None:
    prune_admin_log(db)
    db.add(
        AdminLog(
            at=_now_ms(),
            admin_username=admin.username,
            action=action,
            target=target,
            ip=extract_client_ip(request)[:64],
        )
    )


def _target(db: Session, user_id: int, admin: User, *, allow_self: bool = False) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No such account")
    if not allow_self and user.id == admin.id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "not_on_yourself")
    return user


def _not_admin(user: User) -> None:
    """Another admin is managed on the server (cli remove-admin first): no admin can take
    over another one (temporary password) or lock them out from the app."""
    if user.is_admin:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "target_is_admin")


@router.post("/unlock", response_model=AdminUnlockOut, dependencies=[Depends(rate_limit_auth)])
def unlock(
    body: AdminUnlockIn,
    request: Request,
    admin: Annotated[User, Depends(current_admin)],
    db: DB,
    cfg: Cfg,
    fp: Annotated[str, Depends(get_key_fingerprint)],
) -> AdminUnlockOut:
    _check_admin_password(db, request, admin, body.password, "unlock")
    _log(db, request, admin, "unlock")
    db.commit()
    return AdminUnlockOut(
        admin_token=create_admin_token(admin.id, cfg.jwt_secret, admin.token_version, fp),
        expires_in=ADMIN_TOKEN_TTL_SECONDS,
    )


@router.get("/users", response_model=list[AdminUserOut])
def list_users(admin: Admin, db: DB) -> list[AdminUserOut]:
    counts = dict(
        db.execute(
            select(
                Doc.user_id,
                func.sum(case(((Doc.kind == "workout_log") & Doc.deleted.is_(False), 1), else_=0)),
            ).group_by(Doc.user_id)
        ).all()
    )
    users = db.scalars(select(User).order_by(User.username)).all()
    return [
        AdminUserOut(
            id=u.id,
            username=u.username,
            display_name=u.display_name,
            created_at=u.created_at,
            last_seen_at=u.last_seen_at,
            workouts=int(counts.get(u.id) or 0),
            is_admin=u.is_admin,
            disabled=u.disabled,
            is_you=u.id == admin.id,
        )
        for u in users
    ]


@router.post("/users/{user_id}/reset-password", response_model=AdminTempPassword)
def reset_password(user_id: int, request: Request, admin: Admin, db: DB) -> AdminTempPassword:
    user = _target(db, user_id, admin)
    _not_admin(user)
    temp = secrets.token_urlsafe(9)
    user.password_hash = hash_password(temp)
    user.token_version = (user.token_version or 0) + 1  # signs the account out everywhere
    _log(db, request, admin, "reset_password", user.username)
    db.commit()
    return AdminTempPassword(username=user.username, temporary_password=temp)


@router.post("/users/{user_id}/disable", status_code=status.HTTP_204_NO_CONTENT)
def set_disabled(user_id: int, body: AdminDisable, request: Request, admin: Admin, db: DB) -> None:
    user = _target(db, user_id, admin)
    _not_admin(user)
    if user.disabled == body.disabled:
        return
    user.disabled = body.disabled
    if body.disabled:
        user.token_version = (user.token_version or 0) + 1
    _log(db, request, admin, "disable" if body.disabled else "enable", user.username)
    db.commit()


@router.post("/users/{user_id}/delete", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(user_id: int, body: AdminDelete, request: Request, admin: Admin, db: DB) -> None:
    user = _target(db, user_id, admin)
    if body.confirm_username.strip().lower() != user.username:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "confirm_username_mismatch")
    _not_admin(user)
    _log(db, request, admin, "delete", user.username)
    db.delete(user)
    db.commit()


@router.get("/log", response_model=list[AdminLogOut])
def admin_log(
    admin: Admin, db: DB, limit: Annotated[int, Query(ge=1, le=500)] = 100
) -> list[AdminLogOut]:
    prune_admin_log(db)
    db.commit()
    rows = db.scalars(select(AdminLog).order_by(AdminLog.at.desc(), AdminLog.id.desc()).limit(limit)).all()
    return [
        AdminLogOut(at=r.at, admin_username=r.admin_username, action=r.action, target=r.target, ip=r.ip)
        for r in rows
    ]


@router.post("/server-key", response_model=AdminServerKeyOut, dependencies=[Depends(rate_limit_auth)])
def change_server_key(
    body: AdminServerKeyIn, request: Request, admin: Admin, db: DB, cfg: Cfg
) -> AdminServerKeyOut:
    """New server key: every device is signed out and must type the new key, except this one
    (a fresh session token is returned)."""
    _check_admin_password(db, request, admin, body.password, "server_key")
    new_key = (body.new_key or "").strip() or secrets.token_urlsafe(18)
    if len(new_key) < MIN_KEY_LENGTH:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "key_too_short")
    store_server_key(db, cfg, new_key)
    _log(db, request, admin, "server_key")
    db.commit()
    apply_server_key(request.app, new_key)
    fp = request.app.state.key_fingerprint
    return AdminServerKeyOut(
        server_key=new_key,
        access_token=create_token(admin.id, cfg.jwt_secret, cfg.token_ttl_seconds, admin.token_version, fp),
        expires_in=cfg.token_ttl_seconds,
    )
