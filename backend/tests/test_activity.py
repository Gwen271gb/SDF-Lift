"""Sync cursor (never skips a doc) and the in-memory digests behind the friends routes."""
from datetime import datetime, timedelta
from threading import Barrier, Thread

from app import routes


def workout(id, days_ago=0, weight=100, updated_at=1000, **kw):
    started = (datetime.now() - timedelta(days=days_ago, hours=1)).isoformat(timespec="seconds")
    data = {
        "title": id,
        "startedAt": started,
        "entries": [{"exerciseId": "bench", "sets": [{"weightKg": weight, "reps": 5}]}],
    }
    return {"kind": "workout_log", "id": id, "updated_at": updated_at, "data": data, **kw}


def push(client, h, *docs):
    r = client.post("/api/sync", json={"docs": list(docs)}, headers=h)
    assert r.status_code == 200, r.text
    return r.json()


def get(client, h, url, **params):
    r = client.get(url, params=params, headers=h)
    assert r.status_code == 200, r.text
    return r.json()


def ids(body):
    return {d["id"] for d in body["docs"]}


def test_cursor_survives_a_clock_going_back(client, auth, monkeypatch):
    h = auth()
    push(client, h, workout("a"))
    cursor = get(client, h, "/api/sync")["server_time"]
    monkeypatch.setattr(routes, "_now_ms", lambda: 1_000)
    push(client, h, workout("b"))
    body = get(client, h, "/api/sync", since=cursor)
    assert ids(body) == {"b"}
    assert get(client, h, "/api/sync", since=body["server_time"])["docs"] == []


def test_cursor_from_an_older_server_ahead_of_the_clock(client, auth):
    h = auth()
    push(client, h, workout("a"))
    cursor = get(client, h, "/api/sync", since=10**15)["server_time"]
    push(client, h, workout("b"))
    assert ids(get(client, h, "/api/sync", since=cursor)) == {"b"}


def test_concurrent_pushes_get_distinct_increasing_stamps(client, auth):
    h = auth()
    n = 6
    barrier = Barrier(n)
    stamps, seen, errors = [], set(), []

    def one(i):
        try:
            barrier.wait()
            stamps.append(push(client, h, workout(f"w{i}"))["server_time"])
        except Exception as e:  # noqa: BLE001
            errors.append(e)

    threads = [Thread(target=one, args=(i,)) for i in range(n)]
    for t in threads:
        t.start()
    cursor = 0
    while any(t.is_alive() for t in threads):  # a device pulling meanwhile
        body = get(client, h, "/api/sync", since=cursor)
        seen |= ids(body)
        cursor = body["server_time"]
    seen |= ids(get(client, h, "/api/sync", since=cursor))
    assert not errors
    assert len(set(stamps)) == n
    assert seen == {f"w{i}" for i in range(n)}


def test_same_doc_twice_in_a_batch(client, auth):
    h = auth()
    out = push(client, h, workout("a", updated_at=5, weight=1), workout("a", updated_at=9, weight=2), workout("a", updated_at=7, weight=3))
    assert len(out["accepted"]) == 2 and out["rejected"][0]["reason"] == "stale"
    docs = get(client, h, "/api/sync")["docs"]
    assert len(docs) == 1 and docs[0]["data"]["entries"][0]["sets"][0]["weightKg"] == 2


def test_quota_stays_exact_between_pushes(client, auth, monkeypatch):
    monkeypatch.setattr(routes, "MAX_DOCS_PER_USER", 2)
    h = auth()
    push(client, h, workout("a"))
    push(client, h, workout("b"))
    assert push(client, h, workout("c"))["rejected"][0]["reason"] == "quota"
    push(client, h, {"kind": "workout_log", "id": "a", "updated_at": 2000, "deleted": True})
    assert push(client, h, workout("c"))["rejected"] == []
    client.app.state.activity.usage.clear()  # counted again from the database: same answer
    assert push(client, h, workout("d"))["rejected"][0]["reason"] == "quota"


def test_friends_follow_every_change(client, auth):
    a, b = auth("alice"), auth("bobby")
    push(client, b, workout("w1", days_ago=2, weight=100), workout("w2", days_ago=1, weight=90))

    def view():
        return (
            get(client, a, "/api/friends")[0]["workouts_last_30d"],
            [i["id"] for i in get(client, a, "/api/friends/feed")],
            [p["workout_id"] for p in get(client, a, "/api/friends/prs")["items"]],
        )

    assert view() == (2, ["w2", "w1"], [])
    assert view() == (2, ["w2", "w1"], [])  # from memory
    push(client, b, workout("w2", days_ago=1, weight=110, updated_at=2000))  # edited: now a record
    assert view() == (2, ["w2", "w1"], ["w2"])
    push(client, b, {"kind": "workout_log", "id": "w2", "updated_at": 3000, "deleted": True})
    assert view() == (1, ["w1"], [])
    client.patch("/api/me", json={"share_with_friends": False}, headers=b)
    assert get(client, a, "/api/friends") == [] and get(client, a, "/api/friends/feed") == []
