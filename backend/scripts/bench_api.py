"""Times the API on a temporary database: 8 accounts with 400 workouts each.

    python scripts/bench_api.py [path of a backend directory, default: this one]

In-process (no network), so the figures are the server's own work.
"""
from __future__ import annotations

import json
import statistics
import sys
import tempfile
import time
from datetime import datetime, timedelta
from pathlib import Path

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent.parent).resolve()
sys.path.insert(0, str(ROOT))

from fastapi.testclient import TestClient  # noqa: E402

from app.config import Settings  # noqa: E402
from app.db import Base  # noqa: E402
from app.factory import create_app  # noqa: E402

USERS, WORKOUTS = 8, 400
KEY = "bench-key-0123456789"


def workout(user: int, i: int) -> dict:
    day = datetime.now() - timedelta(days=i * 2, hours=user)
    return {
        "kind": "workout_log", "id": f"log-{i}", "updated_at": 1_000 + i, "deleted": False,
        "data": {
            "id": f"log-{i}", "title": f"Push {i % 4}", "colorId": "indigo", "startedAt": day.isoformat(timespec="seconds"),
            "durationMinutes": 70, "kcal": 350,
            "entries": [
                {"exerciseId": f"ex-{(i + e) % 20}", "sets": [
                    {"id": f"s-{i}-{e}-{s}", "reps": 5 + (i + s) % 8, "weightKg": 60 + (WORKOUTS - i) / 10 + s, "setType": "working", "isWarmup": False}
                    for s in range(4)]}
                for e in range(6)],
        },
    }


def timed(fn, n: int) -> float:
    out = []
    for _ in range(n):
        t = time.perf_counter()
        r = fn()
        out.append((time.perf_counter() - t) * 1000)
        assert r.status_code < 300, r.text[:300]
    return round(statistics.median(out), 1)


with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
    app = create_app(Settings(
        jwt_secret="bench-0123456789-abcdefghijklmnop-secret", server_key=KEY,
        database_url=f"sqlite:///{Path(tmp).as_posix()}/bench.db", rate_limit_enabled=False,
    ))
    Base.metadata.create_all(app.state.engine)
    client = TestClient(app)
    auth, pushes = [], []
    for u in range(USERS):
        r = client.post("/api/auth/register", json={"username": f"user{u}", "password": "password123"}, headers={"X-Server-Key": KEY})
        auth.append({"Authorization": f"Bearer {r.json()['access_token']}"})
        docs = [workout(u, i) for i in range(WORKOUTS)]
        pushes.append(timed(lambda: client.post("/api/sync", json={"docs": docs}, headers=auth[u]), 1))
    get = lambda url: (lambda: client.get(url, headers=auth[0]))  # noqa: E731
    cursor = client.get("/api/sync", headers=auth[0]).json()["server_time"]
    one = {"docs": [{**workout(0, 1), "updated_at": 5_000}]}
    print(json.dumps({
        "root": str(ROOT.name),
        "push_400_workouts_ms": round(statistics.median(pushes), 1),
        "friends_ms": timed(get("/api/friends"), 9),
        "friends_feed_ms": timed(get("/api/friends/feed"), 9),
        "friends_prs_ms": timed(get("/api/friends/prs"), 9),
        "pull_all_ms": timed(get("/api/sync"), 9),
        "pull_nothing_new_ms": timed(get(f"/api/sync?since={cursor + 1}"), 15),
        "push_one_ms": timed(lambda: client.post("/api/sync", json=one, headers=auth[0]), 15),
    }, indent=1))
    app.state.engine.dispose()
