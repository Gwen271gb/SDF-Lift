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
# Far above any real weight, rep count or duration: a larger value is bogus.
MAX_NUMBER = 1_000_000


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
    return f if math.isfinite(f) and abs(f) <= MAX_NUMBER else default


def clean_text(value: str) -> str:
    """Lone surrogates (half an emoji) cannot be encoded: one in a title used to make the feed
    fail for every user."""
    return value.encode("utf-8", "replace").decode("utf-8")


def _text(v: Any, limit: int) -> str | None:
    return clean_text(v[:limit]) if isinstance(v, str) else None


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
        exercises.append({"exerciseId": clean_text(e["exerciseId"][:MAX_ID_CHARS]), "sets": sets})
    return {
        "id": doc_id,
        "title": _text(data.get("title"), MAX_TITLE_CHARS) or "",
        "startedAt": clean_text(started),
        "durationMinutes": _num(data.get("durationMinutes")),
        "colorId": _text(data.get("colorId"), 32),
        "exercises": exercises,
        "_dt": dt,
    }


def days_ago(n: int) -> datetime:
    return datetime.now(timezone.utc) - timedelta(days=n)


def estimated_1rm(weight: float, reps: int) -> float:
    """Epley, like the app's default formula; a single is the weight itself."""
    return weight if reps <= 1 else weight * (1 + reps / 30)


def find_prs(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Personal records of one user's workouts (feed summaries, any order).

    A workout sets a record on an exercise when its heaviest set beats every earlier
    workout ("weight"), or else when its best estimated 1RM does ("e1rm"). Warm-ups
    count, like in the app. The first workout of an exercise is not a record (it
    would make every new exercise a notification). Bodyweight sets (0 kg) are ignored.
    """
    best_weight: dict[str, float] = {}
    best_e1rm: dict[str, float] = {}
    out: list[dict[str, Any]] = []
    for item in sorted(items, key=lambda i: i["_dt"]):
        for ex in item["exercises"]:
            sets = [s for s in ex["sets"] if s["weightKg"] > 0 and s["reps"] >= 1]
            if not sets:
                continue
            ex_id = ex["exerciseId"]
            heaviest = max(sets, key=lambda s: (s["weightKg"], s["reps"]))
            top = max(sets, key=lambda s: estimated_1rm(s["weightKg"], s["reps"]))
            top_e1rm = estimated_1rm(top["weightKg"], top["reps"])
            if ex_id in best_weight:
                record = None
                if heaviest["weightKg"] > best_weight[ex_id] + 1e-6:
                    record = ("weight", heaviest)
                elif top_e1rm > best_e1rm[ex_id] + 0.05:
                    record = ("e1rm", top)
                if record is not None:
                    kind, s = record
                    out.append({
                        "workout_id": item["id"],
                        "workout_title": item["title"],
                        "startedAt": item["startedAt"],
                        "exerciseId": ex_id,
                        "kind": kind,
                        "weightKg": s["weightKg"],
                        "reps": s["reps"],
                        "e1rmKg": round(estimated_1rm(s["weightKg"], s["reps"]), 1),
                        "_item": item,
                    })
            best_weight[ex_id] = max(best_weight.get(ex_id, 0), heaviest["weightKg"])
            best_e1rm[ex_id] = max(best_e1rm.get(ex_id, 0), top_e1rm)
    return out
