"""Per-account digests of the stored docs, kept in memory.

Opening the friends page used to parse every workout of every account. Each account now has a
small digest (workout dates, recent records), rebuilt only when its docs changed, and the full
workouts are read only for the few that are sent.
"""
from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .friends import find_prs, summarize_workout
from .models import Doc, User

# Changes whenever the docs of an account do: each push gives a new, higher synced_at
# (see routes._lock_and_stamp). created_at: SQLite can reuse the id of a deleted account.
Version = tuple[int, int, int]


@dataclass(frozen=True, slots=True)
class WorkoutRef:
    at: datetime
    doc_id: str
    started_at: str


@dataclass(frozen=True, slots=True)
class Digest:
    version: Version
    workouts: list[WorkoutRef]
    # Every record of the account: (date of the workout, its synced_at, record).
    prs: list[tuple[datetime, int, dict[str, Any]]]


@dataclass(slots=True)
class Usage:
    synced_at: int
    created_at: int
    docs: int
    size: int
    total_rows: int = 0


@dataclass(slots=True)
class ActivityCache:
    digests: dict[int, Digest] = field(default_factory=dict)
    usage: dict[int, Usage] = field(default_factory=dict)

    def load(self, db: Session, users: Iterable[User]) -> dict[int, Digest]:
        """Digest of each user, reading the docs of those that changed only."""
        users = list(users)
        # Read before the docs: a push in between makes the digest look old, never too recent.
        stamps = {
            uid: (last, count)
            for uid, last, count in db.execute(
                select(Doc.user_id, func.max(Doc.synced_at), func.count())
                .where(Doc.user_id.in_([u.id for u in users]))
                .group_by(Doc.user_id)
            )
        }
        out: dict[int, Digest] = {}
        for user in users:
            version = (user.created_at, *stamps.get(user.id, (0, 0)))
            digest = self.digests.get(user.id)
            if digest is None or digest.version != version:
                digest = _build(db, user.id, version)
                self.digests[user.id] = digest
            out[user.id] = digest
        return out


def _build(db: Session, user_id: int, version: Version) -> Digest:
    items = []
    for doc_id, synced_at, data in db.execute(
        select(Doc.id, Doc.synced_at, Doc.data).where(
            Doc.user_id == user_id, Doc.kind == "workout_log", Doc.deleted.is_(False)
        )
    ):
        item = summarize_workout(doc_id, data)
        if item is not None:
            item["_synced"] = synced_at
            items.append(item)
    prs = []
    for pr in find_prs(items):
        item = pr.pop("_item")  # the whole workout: not kept in memory
        prs.append((item["_dt"], item["_synced"], pr))
    return Digest(version, [WorkoutRef(i["_dt"], i["id"], i["startedAt"]) for i in items], prs)


def load_workouts(db: Session, wanted: Iterable[tuple[int, str]]) -> dict[tuple[int, str], dict[str, Any]]:
    """Feed summaries of the given (user id, workout id)."""
    by_user: dict[int, list[str]] = {}
    for user_id, doc_id in wanted:
        by_user.setdefault(user_id, []).append(doc_id)
    out: dict[tuple[int, str], dict[str, Any]] = {}
    for user_id, ids in by_user.items():
        for doc_id, data in db.execute(
            select(Doc.id, Doc.data).where(
                Doc.user_id == user_id, Doc.kind == "workout_log", Doc.id.in_(ids), Doc.deleted.is_(False)
            )
        ):
            item = summarize_workout(doc_id, data)
            if item is not None:
                out[(user_id, doc_id)] = item
    return out
