def doc(id="w1", updated_at=1000, kind="workout_log", **kw):
    return {"kind": kind, "id": id, "updated_at": updated_at, "data": {"name": "Push"}, **kw}


def push(client, h, *docs):
    r = client.post("/api/sync", json={"docs": list(docs)}, headers=h)
    assert r.status_code == 200, r.text
    return r.json()


def pull(client, h, since=0):
    r = client.get("/api/sync", params={"since": since}, headers=h)
    assert r.status_code == 200
    return r.json()


def test_requires_auth(client):
    assert client.get("/api/sync").status_code == 401
    assert client.post("/api/sync", json={"docs": []}).status_code == 401


def test_upsert_and_pull(client, auth):
    h = auth()
    out = push(client, h, doc("w1"), doc("t1", kind="template"))
    assert len(out["accepted"]) == 2 and out["rejected"] == []
    docs = pull(client, h)["docs"]
    assert {d["id"] for d in docs} == {"w1", "t1"}
    assert docs[0]["data"] == {"name": "Push"}


def test_last_write_wins(client, auth):
    h = auth()
    push(client, h, doc(updated_at=2000, data={"v": 2}))
    out = push(client, h, doc(updated_at=1000, data={"v": 1}))
    assert out["accepted"] == [] and out["rejected"][0]["reason"] == "stale"
    assert pull(client, h)["docs"][0]["data"] == {"v": 2}
    push(client, h, doc(updated_at=3000, data={"v": 3}))
    assert pull(client, h)["docs"][0]["data"] == {"v": 3}


def test_tombstone(client, auth):
    h = auth()
    push(client, h, doc(updated_at=1000))
    push(client, h, {"kind": "workout_log", "id": "w1", "updated_at": 2000, "deleted": True})
    d = pull(client, h)["docs"][0]
    assert d["deleted"] is True and d["data"] is None
    # older resurrect attempt is rejected
    assert push(client, h, doc(updated_at=1500))["rejected"]


def test_since_filter(client, auth):
    h = auth()
    push(client, h, doc("a"))
    t = pull(client, h)["server_time"]
    import time

    time.sleep(0.01)
    push(client, h, doc("b"))
    ids = {d["id"] for d in pull(client, h, since=t)["docs"]}
    assert ids == {"b"}


def test_user_isolation(client, auth):
    a, b = auth("alice"), auth("bobby")
    push(client, a, doc("w1", data={"owner": "alice"}))
    assert pull(client, b)["docs"] == []
    push(client, b, doc("w1", updated_at=5, data={"owner": "bobby"}))
    assert pull(client, a)["docs"][0]["data"] == {"owner": "alice"}


def test_validation(client, auth):
    h = auth()
    bad = client.post("/api/sync", json={"docs": [doc(kind="nope")]}, headers=h)
    assert bad.status_code == 422
    big = doc(data={"x": "y" * (300 * 1024)})
    assert client.post("/api/sync", json={"docs": [big]}, headers=h).status_code == 422