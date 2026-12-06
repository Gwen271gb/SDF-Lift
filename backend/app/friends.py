from __future__ import annotations

import math
from datetime import datetime, timedelta, timezone
from typing import Any

# A friend's workout is shown to everybody on the server: keep each summary small whatever
# the stored doc holds (a 200 KB title used to be sent as is to every other user).
MAX_TITLE_CHARS = 120
MAX_ID_CHARS = 128
MAX_EXERCISES = 60
MAX_SETS = 60


def parse_iso(value: Any) -> datetime | None:
    if not isinstance(value, str):
        return None
    try:
        dt = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _num(v: Any, default: float = 0) -> float:
    """A finite number, else default (NaN / Infinity in a stored doc used to crash the feed)."""
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return default
    try:
        f = float(v)
    except OverflowError:  # int too large for a float
        return default
    return f if math.isfinite(f) else default


def _text(v: Any, limit: int) -> str | None:
    return v[:limit] if isinstance(v, str) else None


def summarize_workout(doc_id: str, data: Any) -> dict[str, Any] | None:
    """Defensively derive a feed item from a stored LoggedWorkout; None if malformed."""
    if not isinstance(data, dict):
        return None
    started = data.get("startedAt")
    dt = parse_iso(started)
    if dt is None:
        return None
    exercises = []
    entries = data.get("entries")
    for e in entries if isinstance(entries, list) else []:
        if len(exercises) >= MAX_EXERCISES:
            break
        if not isinstance(e, dict) or not isinstance(e.get("exerciseId"), str):
            continue
        sets = []
        for s in e.get("sets") if isinstance(e.get("sets"), list) else []:
            if len(sets) >= MAX_SETS:
                break
            if not isinstance(s, dict):
                continue
            t = _text(s.get("setType"), 16)
            if t is None:
                t = "warmup" if s.get("isWarmup") is True else "working"
            sets.append({"weightKg": _num(s.get("weightKg")), "reps": int(_num(s.get("reps"))), "type": t})
        exercises.append({"exerciseId": e["exerciseId"][:MAX_ID_CHARS], "sets": sets})
    return {
        "id": doc_id,
        "title": _text(data.get("title"), MAX_TITLE_CHARS) or "",
        "startedAt": started,
        "durationMinutes": _num(data.get("durationMinutes")),
        "colorId": _text(data.get("colorId"), 32),
        "exercises": exercises,
        "_dt": dt,
    }


def days_ago(n: int) -> datetime:
    return datetime.now(timezone.utc) - timedelta(days=n)
