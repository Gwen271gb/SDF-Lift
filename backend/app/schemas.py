from __future__ import annotations

import json
import re
from enum import Enum
from typing import Any

from pydantic import BaseModel, Field, field_validator

MAX_DOC_BYTES = 256 * 1024
MAX_BATCH_DOCS = 500
# Nesting of a doc's data (real docs need < 10 levels). Deeper data was accepted but then
# broke the owner's GET /api/sync.
MAX_DOC_DEPTH = 32
# Client timestamps are JS milliseconds: anything above Number.MAX_SAFE_INTEGER is bogus
# (and above 2**63 it overflowed the database column: HTTP 500).
MAX_TIMESTAMP_MS = 2**53 - 1

# ASCII C0/DEL, C1 controls, and Unicode BiDi override/isolate controls that can spoof UI/notifications.
_CONTROL_OR_BIDI_RE = re.compile(r"[\x00-\x1f\x7f-\x9f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]")


def strip_controls(value: str) -> str:
    """Remove control/BiDi characters and replace lone surrogates for safe rendering."""
    safe = value.encode("utf-8", "replace").decode("utf-8")
    return _CONTROL_OR_BIDI_RE.sub("", safe)


def _has_control_or_surrogate(value: str) -> bool:
    if _CONTROL_OR_BIDI_RE.search(value):
        return True
    try:
        value.encode("utf-8")
    except UnicodeEncodeError:
        return True
    return False


def json_depth(value: Any) -> int:
    """Nesting depth of a JSON value (iterative: safe on hostile input)."""
    depth = 0
    stack: list[tuple[Any, int]] = [(value, 1)]
    while stack:
        v, d = stack.pop()
        if isinstance(v, dict):
            depth = max(depth, d)
            stack.extend((x, d + 1) for x in v.values())
        elif isinstance(v, list):
            depth = max(depth, d)
            stack.extend((x, d + 1) for x in v)
    return depth


def clean_json(value: Any) -> Any:
    """Replaces lone surrogates (an emoji cut in half by the app) in every string: they cannot be
    encoded in a response. Replaced, not refused, so a sync is never stuck. Depth checked before."""
    if isinstance(value, str):
        return value.encode("utf-8", "replace").decode("utf-8")
    if isinstance(value, dict):
        return {clean_json(k): clean_json(v) for k, v in value.items()}
    if isinstance(value, list):
        return [clean_json(v) for v in value]
    return value


class Kind(str, Enum):
    workout_log = "workout_log"
    template = "template"
    program = "program"
    custom_exercise = "custom_exercise"
    settings = "settings"


class RegisterIn(BaseModel):
    username: str = Field(min_length=3, max_length=32, pattern=r"^[A-Za-z0-9_.-]+$")
    password: str = Field(min_length=8, max_length=128)

    @field_validator("password")
    @classmethod
    def _no_null_bytes(cls, v: str) -> str:
        if "\x00" in v:
            raise ValueError("password must not contain null bytes")
        return v


class LoginIn(BaseModel):
    username: str = Field(min_length=1, max_length=32)
    password: str = Field(min_length=1, max_length=128)


class ServerInfo(BaseModel):
    app: str = "motion"
    api_version: int


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int


class UserOut(BaseModel):
    id: int
    username: str
    display_name: str | None = None
    share_with_friends: bool = True
    is_admin: bool = False
    # Version (server ms) of the profile picture, None without one.
    avatar_version: int | None = None


# Profile picture: the app sends a small square image (256 px) it has resized itself.
MAX_AVATAR_BYTES = 200 * 1024


class AvatarIn(BaseModel):
    # data:image/(jpeg|png|webp);base64,...  (checked in routes.decode_avatar)
    image: str = Field(min_length=1, max_length=MAX_AVATAR_BYTES * 4 // 3 + 64)


class AvatarOut(BaseModel):
    image: str
    version: int


class AdminUnlockIn(BaseModel):
    password: str = Field(min_length=1, max_length=128)


class AdminUnlockOut(BaseModel):
    admin_token: str
    expires_in: int


class AdminUserOut(BaseModel):
    id: int
    username: str
    display_name: str | None
    created_at: int
    last_seen_at: int | None
    workouts: int
    is_admin: bool
    disabled: bool
    is_you: bool


class AdminTempPassword(BaseModel):
    username: str
    temporary_password: str


class AdminDisable(BaseModel):
    disabled: bool


class AdminDelete(BaseModel):
    confirm_username: str = Field(min_length=1, max_length=32)


class AdminLogOut(BaseModel):
    at: int
    admin_username: str
    action: str
    target: str | None
    ip: str | None


class AdminServerKeyIn(BaseModel):
    password: str = Field(min_length=1, max_length=128)
    # Empty = the server generates a random key.
    new_key: str | None = Field(default=None, max_length=256)

    @field_validator("new_key")
    @classmethod
    def _ascii_header_safe_key(cls, v: str | None) -> str | None:
        if v is None:
            return v
        stripped = v.strip()
        if not stripped:
            return v
        # Sent in the X-Server-Key HTTP header: non-ASCII or control/space chars would break clients.
        if not all(0x21 <= ord(c) <= 0x7E for c in stripped):
            raise ValueError("new_key must contain printable ASCII characters only")
        return v


class AdminServerKeyOut(BaseModel):
    server_key: str
    access_token: str
    token_type: str = "bearer"
    expires_in: int


class MeUpdate(BaseModel):
    display_name: str | None = Field(default=None, max_length=48)
    share_with_friends: bool | None = None

    @field_validator("display_name")
    @classmethod
    def _safe_display_name(cls, v: str | None) -> str | None:
        if v is None:
            return v
        if _has_control_or_surrogate(v):
            raise ValueError("display_name must not contain control characters")
        return v


class PasswordChange(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)

    @field_validator("new_password")
    @classmethod
    def _no_null_bytes(cls, v: str) -> str:
        if "\x00" in v:
            raise ValueError("password must not contain null bytes")
        return v


class FriendOut(BaseModel):
    username: str
    display_name: str | None
    workouts_last_30d: int
    last_workout_at: str | None
    avatar_version: int | None = None

    @field_validator("display_name")
    @classmethod
    def _clean_display_name(cls, v: str | None) -> str | None:
        return strip_controls(v) if v is not None else None


class FeedSet(BaseModel):
    weightKg: float
    reps: int
    type: str


class FeedExercise(BaseModel):
    exerciseId: str
    sets: list[FeedSet]

    @field_validator("exerciseId")
    @classmethod
    def _clean_exercise_id(cls, v: str) -> str:
        return strip_controls(v)


class FeedItem(BaseModel):
    username: str
    display_name: str | None
    avatar_version: int | None = None
    id: str
    title: str
    startedAt: str
    durationMinutes: float
    colorId: str | None
    exercises: list[FeedExercise]

    @field_validator("display_name", "colorId")
    @classmethod
    def _clean_optional_text(cls, v: str | None) -> str | None:
        return strip_controls(v) if v is not None else None

    @field_validator("title")
    @classmethod
    def _clean_title(cls, v: str) -> str:
        return strip_controls(v)


class FriendPr(BaseModel):
    username: str
    display_name: str | None
    workout_id: str
    workout_title: str
    startedAt: str
    exerciseId: str
    # Name of a friend's custom exercise (unknown to the other phones), else None.
    exerciseName: str | None = None
    kind: str  # "weight" (heaviest set ever) | "e1rm" (best estimated 1RM)
    weightKg: float
    reps: int
    e1rmKg: float

    @field_validator("display_name", "exerciseName")
    @classmethod
    def _clean_optional_text(cls, v: str | None) -> str | None:
        return strip_controls(v) if v is not None else None

    @field_validator("workout_title", "exerciseId")
    @classmethod
    def _clean_text(cls, v: str) -> str:
        return strip_controls(v)


class FriendPrsOut(BaseModel):
    # Pass it back as `since` next time.
    server_time: int
    items: list[FriendPr]


class DocIn(BaseModel):
    kind: Kind
    id: str = Field(min_length=1, max_length=128)
    updated_at: int = Field(ge=0, le=MAX_TIMESTAMP_MS)  # client ms timestamp
    deleted: bool = False
    data: dict[str, Any] | None = None

    @field_validator("id")
    @classmethod
    def _safe_id(cls, v: str) -> str:
        if not v.strip() or _has_control_or_surrogate(v):
            raise ValueError("id must be non-blank and free of control characters")
        return v

    @field_validator("updated_at", mode="before")
    @classmethod
    def _reject_bool_timestamp(cls, v: Any) -> Any:
        if isinstance(v, bool):
            raise ValueError("updated_at must be an integer, not a boolean")
        return v

    @field_validator("data")
    @classmethod
    def _check_data(cls, v: dict[str, Any] | None) -> dict[str, Any] | None:
        if v is None:
            return v
        if json_depth(v) > MAX_DOC_DEPTH:
            raise ValueError(f"data is nested deeper than {MAX_DOC_DEPTH} levels")
        v = clean_json(v)
        try:
            # allow_nan=False: NaN / Infinity are not JSON (the app never sends them) and
            # one stored NaN broke the friends feed of every user.
            encoded = json.dumps(v, separators=(",", ":"), allow_nan=False).encode()
        except ValueError:
            raise ValueError("data must not contain NaN or Infinity") from None
        if len(encoded) > MAX_DOC_BYTES:
            raise ValueError(f"data exceeds {MAX_DOC_BYTES} bytes")
        return v


class DocOut(BaseModel):
    kind: Kind
    id: str
    updated_at: int
    deleted: bool
    data: dict[str, Any] | None

    @field_validator("data")
    @classmethod
    def _clean_data(cls, v: dict[str, Any] | None) -> dict[str, Any] | None:
        return clean_json(v)  # docs stored before clean_json was applied on push


class SyncPush(BaseModel):
    docs: list[DocIn] = Field(max_length=MAX_BATCH_DOCS)


class DocRef(BaseModel):
    kind: Kind
    id: str


class Rejected(DocRef):
    # "stale": the server has a newer version (pull it). "quota": the account is full (retry later).
    reason: str


class SyncPushOut(BaseModel):
    accepted: list[DocRef]
    rejected: list[Rejected]
    server_time: int


class SyncPullOut(BaseModel):
    docs: list[DocOut]
    server_time: int