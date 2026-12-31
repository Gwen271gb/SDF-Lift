from __future__ import annotations

import base64
import binascii
import json
import re
import struct
import time
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import Text, case, cast, func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .activity import ActivityCache, Usage, load_workouts
from .config import Settings
from .db import get_db
from .deps import (
    ACCOUNT_DISABLED,
    current_user,
    get_account_limiter,
    get_activity,
    get_key_fingerprint,
    get_settings,
    rate_limit_auth,
    require_server_key,
    too_many_attempts,
)
from .friends import clean_text, days_ago, parse_iso
from .models import Avatar, Doc, User
from .rate_limit import SlidingWindowRateLimiter
from .schemas import (
    MAX_AVATAR_BYTES,
    MAX_TIMESTAMP_MS,
    AvatarIn,
    AvatarOut,
    DocOut,
    DocRef,
    FeedItem,
    FriendOut,
    FriendPr,
    FriendPrsOut,
    LoginIn,
    MeUpdate,
    PasswordChange,
    RegisterIn,
    Rejected,
    ServerInfo,
    SyncPullOut,
    SyncPush,
    SyncPushOut,
    TokenOut,
    UserOut,
)
from .security import create_token, hash_password, verify_password

router = APIRouter(prefix="/api")

DB = Annotated[Session, Depends(get_db)]
Cfg = Annotated[Settings, Depends(get_settings)]
CurrentUser = Annotated[User, Depends(current_user)]
KeyFingerprint = Annotated[str, Depends(get_key_fingerprint)]
AccountLimiter = Annotated[SlidingWindowRateLimiter, Depends(get_account_limiter)]

Activity = Annotated[ActivityCache, Depends(get_activity)]

# Bumped when the app <-> server contract changes in a breaking way.
API_VERSION = 2

# Per-account storage quota (live docs and their JSON size). Years of daily training stay far
# below it; it stops one account from filling the server's disk.
MAX_DOCS_PER_USER = 20_000
MAX_TOTAL_ROWS_PER_USER = MAX_DOCS_PER_USER * 2
MAX_BYTES_PER_USER = 64 * 1024 * 1024

# Pre-computed hash so login timing does not reveal whether a username exists.
_DUMMY_HASH = hash_password("dummy-password")


def _now_ms() -> int:
    return int(time.time() * 1000)


def _token(user: User, cfg: Settings, fingerprint: str) -> TokenOut:
    return TokenOut(
        access_token=create_token(
            user.id, cfg.jwt_secret, cfg.token_ttl_seconds, user.token_version, fingerprint
        ),
        expires_in=cfg.token_ttl_seconds,
    )


def _user_out(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        username=user.username,
        display_name=user.display_name,
        share_with_friends=user.share_with_friends,
        is_admin=user.is_admin,
        avatar_version=user.avatar_updated_at,
    )


# Magic bytes of the accepted image types: the declared type must match the content.
_AVATAR_TYPES = {
    "image/jpeg": lambda b: b.startswith(b"\xff\xd8\xff"),
    "image/png": lambda b: b.startswith(b"\x89PNG\r\n\x1a\n"),
    "image/webp": lambda b: b[:4] == b"RIFF" and b[8:12] == b"WEBP",
}
_DATA_URL = re.compile(r"^data:(image/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$")
# The app resizes profile pictures to 256 px; reject decompression bombs (e.g. 10000x10000 PNGs).
MAX_AVATAR_DIMENSION = 1024


def _image_dimensions(mime: str, data: bytes) -> tuple[int, int] | None:
    if mime == "image/png":
        if len(data) < 24 or data[12:16] != b"IHDR":
            return None
        w, h = struct.unpack(">II", data[16:24])
        return w, h
    if mime == "image/webp":
        if len(data) < 30:
            return None
        chunk = data[12:16]
        if chunk == b"VP8 " and len(data) >= 30 and data[23:26] == b"\x9d\x01\x2a":
            w, h = struct.unpack("<HH", data[26:30])
            return w & 0x3FFF, h & 0x3FFF
        if chunk == b"VP8L" and len(data) >= 25 and data[20] == 0x2F:
            bits = struct.unpack("<I", data[21:25])[0]
            return (bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1
        if chunk == b"VP8X" and len(data) >= 30:
            w = 1 + int.from_bytes(data[24:27], "little")
            h = 1 + int.from_bytes(data[27:30], "little")
            return w, h
        return None
    if mime == "image/jpeg":
        i = 2
        n = len(data)
        while i + 4 <= n:
            while i < n and data[i] == 0xFF:
                i += 1
            if i >= n:
                return None
            marker = data[i]
            i += 1
            if marker in (0xD8, 0xD9, 0x01) or 0xD0 <= marker <= 0xD7:
                continue
            if i + 2 > n:
                return None
            seg_len = struct.unpack(">H", data[i : i + 2])[0]
            if seg_len < 2 or i + seg_len > n:
                return None
            if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
                if seg_len < 7:
                    return None
                h, w = struct.unpack(">HH", data[i + 3 : i + 7])
                return w, h
            i += seg_len
        return None
    return None


def decode_avatar(image: str) -> tuple[str, bytes]:
    """(mime, bytes) of a data URL sent by the app; 422 if it is not a small jpeg/png/webp."""
    match = _DATA_URL.match(image)
    if match is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "image must be a jpeg, png or webp data URL")
    mime = match.group(1)
    try:
        data = base64.b64decode(match.group(2), validate=True)
    except binascii.Error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "image is not valid base64") from None
    if len(data) > MAX_AVATAR_BYTES:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, "image is too large")
    if not _AVATAR_TYPES[mime](data):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "image content does not match its type")
    dims = _image_dimensions(mime, data)
    if dims is None or dims[0] < 1 or dims[1] < 1 or dims[0] > MAX_AVATAR_DIMENSION or dims[1] > MAX_AVATAR_DIMENSION:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "image dimensions are invalid or too large")
    return mime, data


def _next_avatar_version(user: User) -> int:
    # Always increases, even for two changes in the same millisecond.
    return max(_now_ms(), (user.avatar_updated_at or 0) + 1)


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/server/info", response_model=ServerInfo)
def server_info() -> ServerInfo:
    """Public: lets the app check that an address really is a Motion server."""
    return ServerInfo(api_version=API_VERSION)


# Rate limit runs before the key check so the key cannot be brute-forced.
_KEYED = [Depends(rate_limit_auth), Depends(require_server_key)]


@router.post("/server/unlock", status_code=status.HTTP_204_NO_CONTENT, dependencies=_KEYED)
def server_unlock() -> None:
    """Checks the X-Server-Key header (403 if wrong)."""


@router.post(
    "/auth/register",
    response_model=TokenOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=_KEYED,
)
def register(body: RegisterIn, db: DB, cfg: Cfg, fp: KeyFingerprint) -> TokenOut:
    username = body.username.lower()
    if db.scalar(select(User).where(User.username == username)) is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Username already taken")
    if (db.scalar(select(func.count()).select_from(User)) or 0) >= cfg.max_users:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "server_full")
    user = User(username=username, password_hash=hash_password(body.password), created_at=_now_ms())
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Username already taken")
    return _token(user, cfg, fp)


@router.post("/auth/login", response_model=TokenOut, dependencies=_KEYED)
def login(body: LoginIn, db: DB, cfg: Cfg, fp: KeyFingerprint, limiter: AccountLimiter) -> TokenOut:
    username = body.username.lower()
    # Same answer whether or not the account exists.
    retry_after = limiter.blocked(username)
    if retry_after is not None:
        raise too_many_attempts(retry_after)
    user = db.scalar(select(User).where(User.username == username))
    ok = verify_password(body.password, user.password_hash if user else _DUMMY_HASH)
    if user is None or not ok:
        limiter.record(username)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid username or password")
    if user.disabled:
        # Told only after the right password, so it does not reveal which accounts exist.
        raise HTTPException(status.HTTP_403_FORBIDDEN, ACCOUNT_DISABLED)
    return _token(user, cfg, fp)


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser) -> UserOut:
    return _user_out(user)


@router.patch("/me", response_model=UserOut)
def update_me(body: MeUpdate, user: CurrentUser, db: DB) -> UserOut:
    fields = body.model_fields_set
    if "display_name" in fields:
        name = (body.display_name or "").strip()
        user.display_name = name or None
    if "share_with_friends" in fields and body.share_with_friends is not None:
        user.share_with_friends = body.share_with_friends
    db.commit()
    return _user_out(user)


@router.post("/me/password", response_model=TokenOut, dependencies=[Depends(rate_limit_auth)])
def change_password(
    body: PasswordChange, user: CurrentUser, db: DB, cfg: Cfg, fp: KeyFingerprint, limiter: AccountLimiter
) -> TokenOut:
    retry_after = limiter.blocked(user.username)
    if retry_after is not None:
        raise too_many_attempts(retry_after)
    if not verify_password(body.current_password, user.password_hash):
        limiter.record(user.username)
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Current password is incorrect")
    user.password_hash = hash_password(body.new_password)
    user.token_version = (user.token_version or 0) + 1
    db.commit()
    return _token(user, cfg, fp)


@router.put("/me/avatar", response_model=UserOut)
def set_avatar(body: AvatarIn, user: CurrentUser, db: DB) -> UserOut:
    mime, data = decode_avatar(body.image)
    row = db.get(Avatar, user.id)
    if row is None:
        db.add(Avatar(user_id=user.id, mime=mime, data=data))
    else:
        row.mime = mime
        row.data = data
    user.avatar_updated_at = _next_avatar_version(user)
    db.commit()
    return _user_out(user)


@router.delete("/me/avatar", response_model=UserOut)
def delete_avatar(user: CurrentUser, db: DB) -> UserOut:
    row = db.get(Avatar, user.id)
    if row is not None:
        db.delete(row)
    user.avatar_updated_at = None
    db.commit()
    return _user_out(user)


@router.get("/users/{username}/avatar", response_model=AvatarOut)
def get_avatar(username: str, user: CurrentUser, db: DB) -> AvatarOut:
    """Profile picture of yourself or of a friend (same visibility as the friends list)."""
    target = db.scalar(select(User).where(User.username == username.lower()))
    visible = target is not None and (
        target.id == user.id or (target.share_with_friends and not target.disabled)
    )
    row = db.get(Avatar, target.id) if visible and target is not None else None
    if target is None or row is None or target.avatar_updated_at is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No profile picture")
    return AvatarOut(
        image=f"data:{row.mime};base64,{base64.b64encode(row.data).decode()}",
        version=target.avatar_updated_at,
    )


def _sharing_friends(db: Session, me: User, username: str | None = None) -> list[User]:
    query = select(User).where(
        User.share_with_friends.is_(True),
        User.disabled.is_(False),  # suspended: hidden from friends
        User.id != me.id,
    )
    if username is not None:
        query = query.where(User.username == username.lower())
    return list(db.scalars(query.order_by(User.username)))


@router.get("/friends", response_model=list[FriendOut])
def friends(user: CurrentUser, db: DB, activity: Activity) -> list[FriendOut]:
    others = _sharing_friends(db, user)
    digests = activity.load(db, others)
    cutoff = days_ago(30)
    result = []
    for u in others:
        workouts = digests[u.id].workouts
        last = max(workouts, key=lambda w: w.at, default=None)
        result.append(
            FriendOut(
                username=u.username,
                display_name=u.display_name,
                workouts_last_30d=sum(1 for w in workouts if w.at >= cutoff),
                last_workout_at=last.started_at if last else None,
                avatar_version=u.avatar_updated_at,
            )
        )
    return result


@router.get("/friends/feed", response_model=list[FeedItem])
def friends_feed(
    user: CurrentUser,
    db: DB,
    activity: Activity,
    limit: Annotated[int, Query(ge=1, le=100)] = 30,
    before: str | None = None,
    user_filter: Annotated[str | None, Query(alias="user", max_length=64)] = None,
) -> list[FeedItem]:
    """Friends' workouts, newest first; `user` keeps one friend's (their calendar)."""
    before_dt = None
    if before is not None:
        before_dt = parse_iso(before)
        if before_dt is None:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "before must be an ISO timestamp")
    others = {u.id: u for u in _sharing_friends(db, user, user_filter)}
    refs = [
        (w.at, uid, w.doc_id)
        for uid, digest in activity.load(db, others.values()).items()
        for w in digest.workouts
        if before_dt is None or w.at < before_dt
    ]
    refs.sort(key=lambda r: r[0], reverse=True)
    page = [(uid, doc_id) for _, uid, doc_id in refs[:limit]]
    items = load_workouts(db, page)
    return [
        FeedItem(
            username=others[key[0]].username,
            display_name=others[key[0]].display_name,
            avatar_version=others[key[0]].avatar_updated_at,
            **{k: v for k, v in items[key].items() if not k.startswith("_")},
        )
        for key in page
        if key in items  # deleted since the digest was read
    ]


# Records older than this are not notified (a friend importing years of history
# would otherwise send dozens of old records at once).
FRIEND_PR_MAX_AGE_DAYS = 3
FRIEND_PR_LIMIT = 20
# Overlap between two polls (ms): a push stamped just before a poll can be committed just after.
# The apps ignore the records they have already shown.
FRIEND_PR_OVERLAP_MS = 10_000


@router.get("/friends/prs", response_model=FriendPrsOut)
def friends_prs(
    user: CurrentUser,
    db: DB,
    activity: Activity,
    since: Annotated[int, Query(ge=0, le=MAX_TIMESTAMP_MS)] = 0,
) -> FriendPrsOut:
    """Friends' recent personal records, from workouts synced after `since` (server ms).

    Polled by the app (and by the Android background check) to notify friends' records.
    Pass the returned `server_time` back as `since`; the app also keeps the ids it has
    already shown, since an edited workout comes back with a newer sync time.
    """
    server_time = max(0, _now_ms() - FRIEND_PR_OVERLAP_MS)
    others = _sharing_friends(db, user)
    digests = activity.load(db, others)
    cutoff = days_ago(FRIEND_PR_MAX_AGE_DAYS)
    recent = [
        (at, u, pr)
        for u in others
        for at, synced_at, pr in digests[u.id].prs
        if synced_at >= since and at >= cutoff
    ]
    recent.sort(key=lambda r: r[0], reverse=True)
    found = [(u, pr) for _, u, pr in recent[:FRIEND_PR_LIMIT]]
    # Names of the friends' own exercises, which the other phones do not know.
    names: dict[tuple[int, str], str] = {}
    wanted = {(u.id, pr["exerciseId"]) for u, pr in found}
    if wanted:
        rows = db.execute(
            select(Doc.user_id, Doc.id, Doc.data).where(
                Doc.kind == "custom_exercise",
                Doc.deleted.is_(False),
                Doc.user_id.in_({uid for uid, _ in wanted}),
            )
        ).all()
        for uid, doc_id, data in rows:
            name = data.get("name") if isinstance(data, dict) else None
            if (uid, doc_id) in wanted and isinstance(name, str):
                names[(uid, doc_id)] = clean_text(name[:120])
    return FriendPrsOut(
        server_time=server_time,
        items=[
            FriendPr(
                username=u.username,
                display_name=u.display_name,
                exerciseName=names.get((u.id, pr["exerciseId"])),
                **pr,
            )
            for u, pr in found
        ],
    )


@router.get("/sync", response_model=SyncPullOut)
def sync_pull(
    user: CurrentUser, db: DB, since: Annotated[int, Query(ge=0, le=MAX_TIMESTAMP_MS)] = 0
) -> SyncPullOut:
    # Cursor = position after the last write of the account (synced_at always increases, see
    # _lock_and_stamp), not the client's updated_at, so docs pushed late from an offline device
    # are never missed. Read before the docs: a push in between is sent again next time
    # (harmless, applying a doc is idempotent) instead of being skipped.
    cursor = _last_stamp(db, user) + 1
    rows = db.scalars(
        select(Doc).where(Doc.user_id == user.id, Doc.synced_at >= since).order_by(Doc.synced_at, Doc.id)
    ).all()
    return SyncPullOut(
        docs=[
            DocOut(kind=r.kind, id=r.id, updated_at=r.updated_at, deleted=r.deleted, data=r.data)  # type: ignore[arg-type]
            for r in rows
        ],
        server_time=cursor,
    )


def _last_stamp(db: Session, user: User) -> int:
    return db.scalar(select(func.max(Doc.synced_at)).where(Doc.user_id == user.id)) or 0


def _lock_and_stamp(db: Session, user: User) -> tuple[int, int]:
    """(previous, new) synced_at of the account, holding the database write lock until commit.

    The stamp is taken once no other push can commit before this one, and is always higher than
    the previous ones, even if the clock of the Pi goes back: a device that has read up to a
    stamp can never miss an older one committed later.
    """
    db.execute(update(User).where(User.id == user.id).values(token_version=User.token_version))
    last = _last_stamp(db, user)
    return last, max(_now_ms(), last + 1)


def _size(data: dict | None) -> int:
    """Stored size of a doc: same encoding as the JSON column (json.dumps defaults)."""
    return 0 if data is None else len(json.dumps(data))


def _usage(db: Session, user: User) -> tuple[int, int, int]:
    """Live docs, stored JSON size (characters, as _size) and total rows (with tombstones)."""
    docs, size, total_rows = db.execute(
        select(
            func.coalesce(func.sum(case((Doc.deleted.is_(False), 1), else_=0)), 0),
            func.coalesce(func.sum(func.length(cast(Doc.data, Text))), 0),
            func.count(),
        ).where(Doc.user_id == user.id)
    ).one()
    return int(docs), int(size), int(total_rows)


def _stored_docs(db: Session, user: User, body: SyncPush) -> dict[tuple[str, str], Doc]:
    """Stored versions of the pushed docs, in one query per kind."""
    ids: dict[str, set[str]] = {}
    for d in body.docs:
        ids.setdefault(d.kind.value, set()).add(d.id)
    return {
        (row.kind, row.id): row
        for kind, wanted in ids.items()
        for row in db.scalars(select(Doc).where(Doc.user_id == user.id, Doc.kind == kind, Doc.id.in_(wanted)))
    }


@router.post("/sync", response_model=SyncPushOut)
def sync_push(body: SyncPush, user: CurrentUser, db: DB, activity: Activity) -> SyncPushOut:
    accepted: list[DocRef] = []
    rejected: list[Rejected] = []
    last_stamp, server_time = _lock_and_stamp(db, user)
    usage = activity.usage.get(user.id)
    if usage is not None and (usage.synced_at, usage.created_at) == (last_stamp, user.created_at):
        used_docs, used_bytes, total_rows = usage.docs, usage.size, usage.total_rows
    else:
        used_docs, used_bytes, total_rows = _usage(db, user)
    rows = _stored_docs(db, user, body)
    for d in body.docs:
        key = (d.kind.value, d.id)
        row = rows.get(key)
        data = None if d.deleted else d.data
        if row is not None and d.updated_at < row.updated_at:
            rejected.append(Rejected(kind=d.kind, id=d.id, reason="stale"))
            continue
        if row is None and d.deleted:
            # Never stored on the server: no other device has it, so do not create a phantom tombstone.
            accepted.append(DocRef(kind=d.kind, id=d.id))
            continue
        live_before = row is not None and not row.deleted
        add_docs = (0 if d.deleted else 1) - (1 if live_before else 0)
        add_bytes = _size(data) - (_size(row.data) if row is not None else 0)
        add_rows = 1 if row is None else 0
        if (
            (add_docs > 0 and used_docs + add_docs > MAX_DOCS_PER_USER)
            or (add_bytes > 0 and used_bytes + add_bytes > MAX_BYTES_PER_USER)
            or (add_rows > 0 and total_rows + add_rows > MAX_TOTAL_ROWS_PER_USER)
        ):
            rejected.append(Rejected(kind=d.kind, id=d.id, reason="quota"))
            continue
        used_docs += add_docs
        used_bytes += add_bytes
        total_rows += add_rows
        if row is None:
            row = rows[key] = Doc(
                user_id=user.id,
                kind=d.kind.value,
                id=d.id,
                updated_at=d.updated_at,
                synced_at=server_time,
                deleted=d.deleted,
                data=data,
            )
            db.add(row)
        else:  # last-write-wins (ties accepted: idempotent retries)
            row.updated_at = d.updated_at
            row.synced_at = server_time
            row.deleted = d.deleted
            row.data = data
        accepted.append(DocRef(kind=d.kind, id=d.id))
    db.commit()
    if accepted:
        activity.usage[user.id] = Usage(server_time, user.created_at, used_docs, used_bytes, total_rows)
    return SyncPushOut(accepted=accepted, rejected=rejected, server_time=server_time)