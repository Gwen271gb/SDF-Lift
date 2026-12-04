from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any


def parse_iso(value: Any) -> datetime | None:
    if not isinstance(value, str):
        return None
    try:
        dt = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _num(v: Any, default: float = 0) -> float:
    return float(v) if isinstance(v, (int, float)) and not isinstance(v, bool) else default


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
        if not isinstance(e, dict) or not isinstance(e.get("exerciseId"), str):
            continue
        sets = []
        for s in e.get("sets") if isinstance(e.get("sets"), list) else []:
            if not isinstance(s, dict):
                continue
            t = s.get("setType")
            if not isinstance(t, str):
                t = "warmup" if s.get("isWarmup") is True else "working"
            sets.append({"weightKg": _num(s.get("weightKg")), "reps": int(_num(s.get("reps"))), "type": t})
        exercises.append({"exerciseId": e["exerciseId"], "sets": sets})
    title = data.get("title")
    color = data.get("colorId")
    return {
        "id": doc_id,
        "title": title if isinstance(title, str) else "",
        "startedAt": started,
        "durationMinutes": _num(data.get("durationMinutes")),
        "colorId": color if isinstance(color, str) else None,
        "exercises": exercises,
        "_dt": dt,
    }


def days_ago(n: int) -> datetime:
    return datetime.now(timezone.utc) - timedelta(days=n)
