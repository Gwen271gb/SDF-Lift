"""Security hardening: hostile sync data, quotas and request size limits."""
from fastapi.testclient import TestClient

from app import routes
from app.db import Base
from app.factory import create_app
from app.models import Doc, User
from app.rate_limit import rate_limit_key

from .conftest import login, make_settings, register

WORKOUT = {"startedAt": "2026-12-01T10:00:00Z", "entries": []}


def push_raw(client, h, raw: str):
    return client.post("/api/sync", content=raw, headers={**h, "Content-Type": "application/json"})


def test_nan_and_infinity_refused(client, auth):
    h = auth()
    for bad in ("NaN", "Infinity", "-Infinity"):
        raw = (
            '{"docs":[{"kind":"workout_log","id":"w","updated_at":1,"data":'
            '{"startedAt":"2026-12-01T10:00:00Z","entries":[{"exerciseId":"x","sets":[{"reps":' + bad + "}]}]}}]}"
        )
        r = push_raw(client, h, raw)
        assert r.status_code == 422, bad
        assert "NaN or Infinity" in r.text and "input" not in r.json()["detail"][0]


def test_feed_survives_bad_numbers_already_stored(client, auth):
    """Docs stored before the fix (NaN, Infinity, huge ints) no longer break /friends for everyone."""
    alice, bob = auth("alice"), auth("bob")
    assert client.post(
        "/api/sync",
        json={"docs": [{"kind": "workout_log", "id": "w1", "updated_at": 1, "data": WORKOUT}]},
        headers=alice,
    ).status_code == 200
    factory = client.app.state.session_factory
    with factory() as db:
        user = db.query(User).filter_by(username="alice").one()
        row = db.get(Doc, (user.id, "workout_log", "w1"))
        bad_sets = [{"reps": float("nan"), "weightKg": float("inf")}, {"reps": 10**400, "weightKg": -float("inf")}]
        row.data = {**WORKOUT, "durationMinutes": float("nan"), "entries": [{"exerciseId": "x", "sets": bad_sets}]}
        db.commit()
    feed = client.get("/api/friends/feed", headers=bob)
    assert feed.status_code == 200, feed.text
    sets = feed.json()[0]["exercises"][0]["sets"]
    assert sets == [{"weightKg": 0, "reps": 0, "type": "working"}] * 2
    assert client.get("/api/friends", headers=bob).status_code == 200


def test_feed_summaries_are_capped(client, auth):
    alice, bob = auth("alice"), auth("bob")
    sets = [{"reps": 5, "weightKg": 100}] * 70
    data = {**WORKOUT, "title": "A" * 5000, "entries": [{"exerciseId": "x" * 500, "sets": sets}] * 70}
    assert client.post(
        "/api/sync", json={"docs": [{"kind": "workout_log", "id": "w1", "updated_at": 1, "data": data}]}, headers=alice
    ).status_code == 200
    item = client.get("/api/friends/feed", headers=bob).json()[0]
    assert len(item["title"]) == 120
    assert len(item["exercises"]) == 60
    assert len(item["exercises"][0]["sets"]) == 60
    assert len(item["exercises"][0]["exerciseId"]) == 128


def test_deep_nesting_refused_and_owner_pull_keeps_working(client, auth):
    h = auth()
    nested = "[" * 40 + "]" * 40
    raw = '{"docs":[{"kind":"template","id":"t","updated_at":1,"data":{"x":' + nested + "}}]}"
    assert push_raw(client, h, raw).status_code == 422
    assert client.get("/api/sync", headers=h).status_code == 200


def test_timestamps_bounded(client, auth):
    h = auth()
    too_big = 2**53
    r = client.post(
        "/api/sync", json={"docs": [{"kind": "template", "id": "t", "updated_at": too_big, "data": {}}]}, headers=h
    )
    assert r.status_code == 422
    assert client.get(f"/api/sync?since={2**70}", headers=h).status_code == 422
    assert client.get(f"/api/sync?since={too_big - 1}", headers=h).status_code == 200


def test_quota_rejects_new_docs_but_allows_updates_and_deletes(client, auth, monkeypatch):
    monkeypatch.setattr(routes, "MAX_DOCS_PER_USER", 2)
    h = auth()
    docs = [{"kind": "template", "id": f"t{i}", "updated_at": 1, "data": {"exerciseIds": []}} for i in range(3)]
    out = client.post("/api/sync", json={"docs": docs}, headers=h).json()
    assert [d["id"] for d in out["accepted"]] == ["t0", "t1"]
    assert out["rejected"] == [{"kind": "template", "id": "t2", "reason": "quota"}]
    # Updating an existing doc and deleting one stay possible; then there is room again.
    batch = [
        {"kind": "template", "id": "t0", "updated_at": 2, "data": {"exerciseIds": ["a"]}},
        {"kind": "template", "id": "t1", "updated_at": 2, "deleted": True},
        {"kind": "template", "id": "t2", "updated_at": 2, "data": {"exerciseIds": []}},
    ]
    out = client.post("/api/sync", json={"docs": batch}, headers=h).json()
    assert out["rejected"] == [] and len(out["accepted"]) == 3


def test_byte_quota(client, auth, monkeypatch):
    monkeypatch.setattr(routes, "MAX_BYTES_PER_USER", 2000)
    h = auth()
    big = {"kind": "template", "id": "big", "updated_at": 1, "data": {"x": "a" * 1500}}
    assert client.post("/api/sync", json={"docs": [big]}, headers=h).json()["rejected"] == []
    more = {"kind": "template", "id": "more", "updated_at": 1, "data": {"x": "a" * 1000}}
    assert client.post("/api/sync", json={"docs": [more]}, headers=h).json()["rejected"][0]["reason"] == "quota"


def test_request_body_size_limit(tmp_path):
    app = create_app(make_settings(tmp_path, max_body_bytes=10_000))
    Base.metadata.create_all(app.state.engine)
    with TestClient(app) as c:
        h = {"Authorization": "Bearer " + register(c).json()["access_token"]}
        small = {"docs": [{"kind": "template", "id": "t", "updated_at": 1, "data": {"x": "a" * 100}}]}
        assert c.post("/api/sync", json=small, headers=h).status_code == 200
        big = {"docs": [{"kind": "template", "id": "t", "updated_at": 2, "data": {"x": "a" * 20_000}}]}
        assert c.post("/api/sync", json=big, headers=h).status_code == 413

        # Streamed without Content-Length: cut off too.
        def chunks():
            yield b'{"docs":[{"kind":"template","id":"t","updated_at":3,"data":{"x":"'
            for _ in range(30):
                yield b"a" * 1000
            yield b'"}}]}'

        r = c.post("/api/sync", content=chunks(), headers={**h, "Content-Type": "application/json"})
        assert r.status_code == 413
    app.state.engine.dispose()


def test_lone_surrogate_does_not_break_the_feed_or_the_pull(client, auth):
    alice, bob = auth("alice"), auth("bob")
    raw = (
        '{"docs":[{"kind":"workout_log","id":"w1","updated_at":1,"data":'
        '{"startedAt":"2026-12-01\\ud80010:00:00","title":"a\\ud83d","entries":[]}}]}'
    )
    assert push_raw(client, alice, raw).status_code == 200
    assert client.get("/api/sync", headers=alice).status_code == 200
    assert client.get("/api/friends/feed", headers=bob).status_code == 200
    # Stored by an older version, without the cleaning on push.
    with client.app.state.session_factory() as db:
        user = db.query(User).filter_by(username="alice").one()
        db.get(Doc, (user.id, "workout_log", "w1")).data = {
            "startedAt": "2026-12-01\ud80010:00:00", "title": "\ud83d", "entries": [{"exerciseId": "\ud83d"}]
        }
        db.commit()
    assert client.get("/api/sync", headers=alice).json()["docs"][0]["data"]["title"] == "?"
    assert client.get("/api/friends/feed", headers=bob).json()[0]["title"] == "?"


def test_absurd_numbers_are_not_shown_to_friends(client, auth):
    alice, bob = auth("alice"), auth("bob")
    data = {**WORKOUT, "entries": [{"exerciseId": "x", "sets": [{"reps": 1e308, "weightKg": 1e308}]}]}
    client.post("/api/sync", json={"docs": [{"kind": "workout_log", "id": "w", "updated_at": 1, "data": data}]}, headers=alice)
    sets = client.get("/api/friends/feed", headers=bob).json()[0]["exercises"][0]["sets"]
    assert sets == [{"weightKg": 0, "reps": 0, "type": "working"}]


def test_large_body_needs_a_session(client, auth):
    big = b'{"docs":[],"x":"' + b"a" * 600_000 + b'"}'
    json_type = {"Content-Type": "application/json"}
    assert client.post("/api/sync", content=big, headers=json_type).status_code == 413
    forged = {**json_type, "Authorization": "Bearer nope"}
    assert client.post("/api/sync", content=big, headers=forged).status_code == 413
    h = auth()
    assert client.post("/api/auth/login", content=big, headers={**h, **json_type}).status_code == 413
    assert client.post("/api/sync", content=big, headers={**h, **json_type}).status_code == 200


def test_security_headers(client):
    r = client.get("/api/health")
    assert r.headers["cache-control"] == "no-store"
    assert r.headers["x-content-type-options"] == "nosniff"


def test_registration_closes_when_full(tmp_path):
    app = create_app(make_settings(tmp_path, max_users=1))
    Base.metadata.create_all(app.state.engine)
    with TestClient(app) as c:
        assert register(c, "alice").status_code == 201
        assert register(c, "bob").status_code == 503
        assert login(c, "alice").status_code == 200
    app.state.engine.dispose()


def test_wrong_passwords_limited_per_account_across_ips(tmp_path):
    app = create_app(make_settings(tmp_path, rate_limit_enabled=True))
    Base.metadata.create_all(app.state.engine)
    with TestClient(app) as c:
        assert register(c, "alice", headers={"X-Forwarded-For": "9.9.9.9"}).status_code == 201
        codes = [
            login(c, "alice", "wrong-password", headers={"X-Forwarded-For": f"8.8.8.{i}"}).status_code
            for i in range(11)
        ]
        assert codes == [401] * 10 + [429]
        other = login(c, "nobody", "wrong-password", headers={"X-Forwarded-For": "7.7.7.7"})
        assert other.status_code == 401
    app.state.engine.dispose()


def test_ipv6_counted_per_64():
    assert rate_limit_key("2001:db8:1:2::1") == rate_limit_key("2001:db8:1:2:ffff::9")
    assert rate_limit_key("2001:db8:1:2::1") != rate_limit_key("2001:db8:1:3::1")
    assert rate_limit_key("::ffff:1.2.3.4") == rate_limit_key("1.2.3.4") == "1.2.3.4"
