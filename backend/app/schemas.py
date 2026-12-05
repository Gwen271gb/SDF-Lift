from __future__ import annotations

import json
from enum import Enum
from typing import Any

from pydantic import BaseModel, Field, field_validator

MAX_DOC_BYTES = 256 * 1024
MAX_BATCH_DOCS = 500


class Kind(str, Enum):
    workout_log = "workout_log"
    template = "template"
    program = "program"
    custom_exercise = "custom_exercise"
    settings = "settings"


class RegisterIn(BaseModel):
    username: str = Field(min_length=3, max_length=32, pattern=r"^[A-Za-z0-9_.-]+$")
    password: str = Field(min_length=8, max_length=128)


class LoginIn(BaseModel):
    username: str = Field(max_length=32)
    password: str = Field(max_length=128)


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


class MeUpdate(BaseModel):
    display_name: str | None = Field(default=None, max_length=48)
    share_with_friends: bool | None = None


class PasswordChange(BaseModel):
    current_password: str = Field(max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class FriendOut(BaseModel):
    username: str
    display_name: str | None
    workouts_last_30d: int
    last_workout_at: str | None


class FeedSet(BaseModel):
    weightKg: float
    reps: int
    type: str


class FeedExercise(BaseModel):
    exerciseId: str
    sets: list[FeedSet]


class FeedItem(BaseModel):
    username: str
    display_name: str | None
    id: str
    title: str
    startedAt: str
    durationMinutes: float
    colorId: str | None
    exercises: list[FeedExercise]


class DocIn(BaseModel):
    kind: Kind
    id: str = Field(min_length=1, max_length=128)
    updated_at: int = Field(ge=0)  # client ms timestamp
    deleted: bool = False
    data: dict[str, Any] | None = None

    @field_validator("data")
    @classmethod
    def _cap_size(cls, v: dict[str, Any] | None) -> dict[str, Any] | None:
        if v is not None and len(json.dumps(v, separators=(",", ":")).encode()) > MAX_DOC_BYTES:
            raise ValueError(f"data exceeds {MAX_DOC_BYTES} bytes")
        return v


class DocOut(BaseModel):
    kind: Kind
    id: str
    updated_at: int
    deleted: bool
    data: dict[str, Any] | None


class SyncPush(BaseModel):
    docs: list[DocIn] = Field(max_length=MAX_BATCH_DOCS)


class DocRef(BaseModel):
    kind: Kind
    id: str


class Rejected(DocRef):
    reason: str  # "stale": server has a newer version (pull it)


class SyncPushOut(BaseModel):
    accepted: list[DocRef]
    rejected: list[Rejected]
    server_time: int


class SyncPullOut(BaseModel):
    docs: list[DocOut]
    server_time: int