"""Sync load test: several devices per account pushing and pulling at the same time.

    python scripts/load_sync.py

Starts a real server on a temporary database, then checks that every device ends up
with every workout (none lost between a push and a pull) and that no request fails.
"""
from __future__ import annotations

import json
import os
import statistics
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PORT, KEY = 8017, "load-key-0123456789"
BASE = f"http://127.0.0.1:{PORT}/api"
USERS, DEVICES, ROUNDS = 6, 3, 40

times: dict[str, list[float]] = {"push": [], "pull": [], "friends": []}
errors: list[str] = []
lock = threading.Lock()


def call(path: str, body: dict | None = None, token: str | None = None, kind: str | None = None) -> dict:
    headers = {"Content-Type": "application/json", "X-Server-Key": KEY}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    data = None if body is None else json.dumps(body).encode()
    start = time.perf_counter()
    with urllib.request.urlopen(urllib.request.Request(BASE + path, data, headers), timeout=30) as r:
        out = json.load(r)
    if kind:
        with lock:
            times[kind].append((time.perf_counter() - start) * 1000)
    return out


def workout(doc_id: str) -> dict:
    sets = [{"id": f"s{s}", "reps": 8, "weightKg": 80 + s} for s in range(4)]
    return {
        "kind": "workout_log", "id": doc_id, "updated_at": int(time.time() * 1000), "deleted": False,
        "data": {"id": doc_id, "title": "Push", "colorId": "indigo", "startedAt": "2026-12-01T10:00:00",
                 "durationMinutes": 60, "entries": [{"exerciseId": f"ex-{e}", "sets": sets} for e in range(6)]},
    }


def device(token: str, name: str) -> set[str]:
    """Like the app: pull since the last cursor, then push."""
    seen: set[str] = set()
    since = 0
    try:
        for i in range(ROUNDS):
            pull = call(f"/sync?since={since}", token=token, kind="pull")
            seen |= {d["id"] for d in pull["docs"]}
            since = pull["server_time"]
            res = call("/sync", {"docs": [workout(f"{name}-{i}")]}, token, "push")
            if res["rejected"]:
                raise RuntimeError(f"rejected {res['rejected']}")
            if i % 10 == 0:
                call("/friends/feed", token=token, kind="friends")
    except Exception as e:  # noqa: BLE001 - reported at the end
        with lock:
            errors.append(f"{name}: {e!r}")
    finish.wait()
    seen |= {d["id"] for d in call(f"/sync?since={since}", token=token, kind="pull")["docs"]}
    return seen


finish = threading.Barrier(USERS * DEVICES)

with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
    env = {**os.environ, "DATABASE_URL": f"sqlite:///{Path(tmp).as_posix()}/load.db", "SERVER_KEY": KEY,
           "JWT_SECRET": "load-0123456789-abcdefghijklmnop-secret", "RATE_LIMIT_ENABLED": "false"}
    subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], cwd=ROOT, env=env, check=True, capture_output=True)
    server = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "app.main:app", "--port", str(PORT), "--log-level", "warning"], cwd=ROOT, env=env)
    try:
        for _ in range(60):
            try:
                call("/server/info")
                break
            except OSError:
                time.sleep(0.25)
        tokens = [call("/auth/register", {"username": f"user{u}", "password": "password123"})["access_token"] for u in range(USERS)]
        start = time.perf_counter()
        with ThreadPoolExecutor(USERS * DEVICES) as pool:
            jobs = {(u, d): pool.submit(device, tokens[u], f"d{d}") for u in range(USERS) for d in range(DEVICES)}
            missing = {k: DEVICES * ROUNDS - len(j.result()) for k, j in jobs.items()}
        seconds = time.perf_counter() - start
        print(json.dumps({
            "devices": USERS * DEVICES, "requests": sum(map(len, times.values())), "seconds": round(seconds, 1),
            "missing_workouts": sum(missing.values()), "errors": errors[:5],
            **{f"{k}_ms": {"median": round(statistics.median(v)), "p95": round(sorted(v)[int(len(v) * .95)]), "max": round(max(v))}
               for k, v in times.items() if v},
        }, indent=1))
        sys.exit(1 if errors or any(missing.values()) else 0)
    finally:
        server.terminate()
        server.wait()
