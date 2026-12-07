import time
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import sessionmaker

from app import cli
from app.models import Doc, User
from app.security import verify_password

from .conftest import login


def iso(days_ago):
    return (datetime.now(timezone.utc) - timedelta(days=days_ago)).isoformat()


def workout(wid, days_ago, title="Push"):
    return {
        "kind": "workout_log", "id": wid, "updated_at": int(time.time() * 1000), "deleted": False,
        "data": {"id": wid, "title": title, "colorId": "blue", "startedAt": iso(days_ago), "durationMinutes": 50,
                 "entries": [{"exerciseId": "bench", "sets": [
                     {"id": "s1", "reps": 5, "weightKg": 100, "setType": "working"},
                     {"id": "s2", "reps": 10, "weightKg": 40, "isWarmup": True}]}]},
    }


def test_profile_update_and_password(client, auth):
    h = auth("alice")
    me = client.get("/api/me", headers=h).json()
    assert me["display_name"] is None and me["share_with_friends"] is True
    r = client.patch("/api/me", headers=h, json={"display_name": " Al ", "share_with_friends": False})
    assert r.status_code == 200 and r.json()["display_name"] == "Al" and r.json()["share_with_friends"] is False
    assert client.patch("/api/me", headers=h, json={"display_name": ""}).json()["display_name"] is None
    assert client.post("/api/me/password", headers=h, json={"current_password": "nope", "new_password": "newpassword1"}).status_code == 400
    pw_res = client.post("/api/me/password", headers=h, json={"current_password": "password123", "new_password": "newpassword1"})
    assert pw_res.status_code == 200
    body = pw_res.json()
    assert body["token_type"] == "bearer" and body["expires_in"] > 0 and body["access_token"]
    # Old token is revoked; fresh token returned by password change works
    assert client.get("/api/me", headers=h).status_code == 401
    new_h = {"Authorization": f"Bearer {body['access_token']}"}
    assert client.get("/api/me", headers=new_h).status_code == 200
    assert login(client, username="alice", password="newpassword1").status_code == 200
    assert login(client, username="alice", password="password123").status_code == 401


def test_friends_and_feed(client, auth):
    a, b, c = auth("alice"), auth("bob"), auth("carol")
    client.post("/api/sync", headers=b, json={"docs": [
        workout("w1", 1), workout("w2", 3, "Legs"), workout("old", 40),
        {"kind": "workout_log", "id": "bad", "updated_at": 1, "deleted": False, "data": {"startedAt": "nope"}},
        {**workout("del", 0), "deleted": True},
    ]})
    client.post("/api/sync", headers=c, json={"docs": [workout("c1", 2, "Pull")]})
    client.patch("/api/me", headers=c, json={"share_with_friends": False})
    fr = client.get("/api/friends", headers=a).json()
    assert [f["username"] for f in fr] == ["bob"]
    assert fr[0]["workouts_last_30d"] == 2 and fr[0]["last_workout_at"]
    feed = client.get("/api/friends/feed", headers=a).json()
    assert [i["id"] for i in feed] == ["w1", "w2", "old"]
    assert feed[0]["username"] == "bob" and feed[0]["colorId"] == "blue"
    assert feed[0]["exercises"][0]["sets"] == [
        {"weightKg": 100.0, "reps": 5, "type": "working"}, {"weightKg": 40.0, "reps": 10, "type": "warmup"}]
    assert len(client.get("/api/friends/feed?limit=1", headers=a).json()) == 1
    older = client.get("/api/friends/feed", headers=a, params={"before": feed[0]["startedAt"]}).json()
    assert [i["id"] for i in older] == ["w2", "old"]
    assert client.get("/api/friends/feed?before=zzz", headers=a).status_code == 422
    assert [i["id"] for i in client.get("/api/friends/feed", headers=b).json()] == []  # never own / not sharing
    assert client.get("/api/friends").status_code == 401


def test_feed_of_one_friend(client, auth):
    a, b, c, d = auth("alice"), auth("bob"), auth("carol"), auth("dave")
    client.post("/api/sync", headers=b, json={"docs": [workout("b1", 1), workout("b2", 20), workout("b3", 60)]})
    client.post("/api/sync", headers=c, json={"docs": [workout("c1", 2)]})
    client.post("/api/sync", headers=d, json={"docs": [workout("d1", 3)]})
    client.patch("/api/me", headers=d, json={"share_with_friends": False})
    bob = client.get("/api/friends/feed", headers=a, params={"user": "bob"}).json()
    assert [i["id"] for i in bob] == ["b1", "b2", "b3"] and {i["username"] for i in bob} == {"bob"}
    older = client.get("/api/friends/feed", headers=a, params={"user": "bob", "limit": 1, "before": bob[0]["startedAt"]})
    assert [i["id"] for i in older.json()] == ["b2"]
    # Not sharing, unknown, or yourself: nothing.
    for name in ("dave", "ghost", "alice"):
        assert client.get("/api/friends/feed", headers=a, params={"user": name}).json() == []
    assert client.get("/api/friends/feed", headers=a, params={"user": "x" * 65}).status_code == 422


def lift(wid, days_ago, sets, exercise="bench"):
    return {
        "kind": "workout_log", "id": wid, "updated_at": int(time.time() * 1000), "deleted": False,
        "data": {"id": wid, "title": wid, "startedAt": iso(days_ago), "durationMinutes": 40,
                 "entries": [{"exerciseId": exercise, "sets": [
                     {"id": f"{wid}-{i}", "weightKg": w, "reps": r} for i, (w, r) in enumerate(sets)]}]},
    }


def test_friends_prs(client, auth):
    a, b, c = auth("alice"), auth("bob"), auth("carol")
    first = client.get("/api/friends/prs", headers=a).json()
    assert first["items"] == [] and first["server_time"] > 0
    client.post("/api/sync", headers=b, json={"docs": [
        lift("b0", 10, [(100, 5)]),                 # first time: not a record
        lift("b1", 2, [(105, 3)]),                  # heavier: weight record
        lift("b2", 1, [(100, 8)]),                  # lighter but better e1RM: e1rm record
        lift("b3", 0.5, [(90, 5)]),                 # nothing
        lift("b4", 0.2, [(0, 20)], "pullup"),       # bodyweight: ignored
        lift("b5", 0.1, [(30, 10)], "my-curl"),     # first time
        lift("b6", 0.05, [(35, 10)], "my-curl"),    # custom exercise record
        {"kind": "custom_exercise", "id": "my-curl", "updated_at": 1, "deleted": False,
         "data": {"id": "my-curl", "name": "Curl maison"}},
    ]})
    client.post("/api/sync", headers=c, json={"docs": [lift("c0", 5, [(50, 5)]), lift("c1", 1, [(60, 5)])]})
    client.patch("/api/me", headers=c, json={"share_with_friends": False})
    prs = client.get("/api/friends/prs", headers=a).json()["items"]
    assert [(p["workout_id"], p["kind"]) for p in prs] == [("b6", "weight"), ("b2", "e1rm"), ("b1", "weight")]
    assert prs[0]["exerciseName"] == "Curl maison" and prs[1]["exerciseName"] is None
    assert prs[2]["weightKg"] == 105 and prs[2]["reps"] == 3 and prs[2]["username"] == "bob"
    # Nothing new since the last call; own records are never listed.
    later = client.get("/api/friends/prs", headers=a, params={"since": first["server_time"] + 10**9}).json()
    assert later["items"] == []
    assert client.get("/api/friends/prs", headers=b).json()["items"] == []
    # Old records (a friend importing history) are not notified.
    client.post("/api/sync", headers=b, json={"docs": [lift("old0", 30, [(10, 5)], "row"), lift("old1", 20, [(20, 5)], "row")]})
    assert "old1" not in {p["workout_id"] for p in client.get("/api/friends/prs", headers=a).json()["items"]}
    assert client.get("/api/friends/prs").status_code == 401


def test_cli(client, auth, tmp_path, monkeypatch, capsys):
    alice_h = auth("alice"); auth("bob")
    monkeypatch.setenv("DATABASE_URL", client.app.state.settings.database_url)
    assert cli.main(["list-users"]) == 0
    assert "alice" in capsys.readouterr().out
    assert cli.main(["reset-password", "alice"]) == 0
    temp = capsys.readouterr().out.strip().split(": ")[1]
    assert client.get("/api/me", headers=alice_h).status_code == 401
    assert login(client, username="alice", password=temp).status_code == 200
    assert cli.main(["reset-password", "ghost"]) == 1
    assert cli.main(["delete-user", "bob"]) == 2
    assert cli.main(["delete-user", "bob", "--yes"]) == 0
    assert login(client, username="bob", password="password123").status_code == 401
