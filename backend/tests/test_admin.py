from sqlalchemy import select

from app.cli import main as cli_main
from app.models import AdminLog, User

from .conftest import KEY, key_header, login, register


def _make_admin(client, username="admin"):
    with client.app.state.session_factory() as db:
        user = db.scalar(select(User).where(User.username == username))
        user.is_admin = True
        db.commit()


def _setup(client, auth):
    admin = auth("admin")
    _make_admin(client)
    bob = auth("bob")
    return admin, bob


def _unlock(client, admin, password="password123"):
    r = client.post("/api/admin/unlock", json={"password": password}, headers=admin)
    assert r.status_code == 200, r.text
    return {**admin, "X-Admin-Token": r.json()["admin_token"]}


def _user_id(client, unlocked, username):
    users = client.get("/api/admin/users", headers=unlocked).json()
    return next(u["id"] for u in users if u["username"] == username)


def test_me_reports_admin_role(client, auth):
    admin, bob = _setup(client, auth)
    assert client.get("/api/me", headers=admin).json()["is_admin"] is True
    assert client.get("/api/me", headers=bob).json()["is_admin"] is False


def test_non_admin_and_locked_admin_are_refused(client, auth):
    admin, bob = _setup(client, auth)
    assert client.post("/api/admin/unlock", json={"password": "password123"}, headers=bob).status_code == 403
    assert client.get("/api/admin/users", headers=bob).status_code == 403
    # Admin without the unlock token.
    r = client.get("/api/admin/users", headers=admin)
    assert r.status_code == 403 and r.json()["detail"] == "admin_unlock_required"
    # Wrong password: no token.
    assert client.post("/api/admin/unlock", json={"password": "nope"}, headers=admin).status_code == 400


def test_admin_token_is_not_a_session_token_and_vice_versa(client, auth):
    admin, _ = _setup(client, auth)
    unlocked = _unlock(client, admin)
    admin_token = unlocked["X-Admin-Token"]
    assert client.get("/api/me", headers={"Authorization": f"Bearer {admin_token}"}).status_code == 401
    session_token = admin["Authorization"].removeprefix("Bearer ")
    r = client.get("/api/admin/users", headers={**admin, "X-Admin-Token": session_token})
    assert r.status_code == 403


def test_list_users_shows_counts_not_content(client, auth):
    admin, bob = _setup(client, auth)
    client.post(
        "/api/sync",
        json={"docs": [{"kind": "workout_log", "id": "w1", "updated_at": 1, "data": {"title": "Secret"}}]},
        headers=bob,
    )
    unlocked = _unlock(client, admin)
    users = client.get("/api/admin/users", headers=unlocked).json()
    row = next(u for u in users if u["username"] == "bob")
    assert row["workouts"] == 1 and row["is_admin"] is False and row["disabled"] is False
    assert "Secret" not in str(users)
    assert next(u for u in users if u["username"] == "admin")["is_you"] is True


def test_reset_password_signs_the_user_out(client, auth):
    admin, bob = _setup(client, auth)
    unlocked = _unlock(client, admin)
    r = client.post(f"/api/admin/users/{_user_id(client, unlocked, 'bob')}/reset-password", headers=unlocked)
    temp = r.json()["temporary_password"]
    assert client.get("/api/me", headers=bob).status_code == 401
    assert login(client, "bob", temp).status_code == 200


def test_disable_and_enable(client, auth):
    admin, bob = _setup(client, auth)
    unlocked = _unlock(client, admin)
    bob_id = _user_id(client, unlocked, "bob")
    assert client.post(f"/api/admin/users/{bob_id}/disable", json={"disabled": True}, headers=unlocked).status_code == 204
    assert client.get("/api/me", headers=bob).status_code == 401
    r = login(client, "bob")
    assert r.status_code == 403 and r.json()["detail"] == "account_disabled"
    # A wrong password does not reveal that the account is suspended.
    assert login(client, "bob", "wrong-password").status_code == 401
    client.post(f"/api/admin/users/{bob_id}/disable", json={"disabled": False}, headers=unlocked)
    assert login(client, "bob").status_code == 200


def test_delete_needs_the_username_and_not_on_yourself(client, auth):
    admin, _ = _setup(client, auth)
    unlocked = _unlock(client, admin)
    bob_id = _user_id(client, unlocked, "bob")
    me_id = _user_id(client, unlocked, "admin")
    assert client.post(f"/api/admin/users/{bob_id}/delete", json={"confirm_username": "bo"}, headers=unlocked).status_code == 400
    assert client.post(f"/api/admin/users/{me_id}/delete", json={"confirm_username": "admin"}, headers=unlocked).status_code == 400
    assert client.post(f"/api/admin/users/{me_id}/disable", json={"disabled": True}, headers=unlocked).status_code == 400
    assert client.post(f"/api/admin/users/{bob_id}/delete", json={"confirm_username": "Bob"}, headers=unlocked).status_code == 204
    assert login(client, "bob").status_code == 401


def test_actions_are_logged(client, auth):
    admin, _ = _setup(client, auth)
    unlocked = _unlock(client, admin)
    client.post(f"/api/admin/users/{_user_id(client, unlocked, 'bob')}/reset-password", headers=unlocked)
    log = client.get("/api/admin/log", headers=unlocked).json()
    assert [e["action"] for e in log][:2] == ["reset_password", "unlock"]
    assert log[0]["target"] == "bob" and log[0]["admin_username"] == "admin"


def test_change_server_key(client, auth):
    admin, bob = _setup(client, auth)
    unlocked = _unlock(client, admin)
    assert client.post("/api/admin/server-key", json={"password": "password123", "new_key": "short"}, headers=unlocked).status_code == 422
    assert client.post("/api/admin/server-key", json={"password": "nope"}, headers=unlocked).status_code == 400
    r = client.post("/api/admin/server-key", json={"password": "password123"}, headers=unlocked)
    assert r.status_code == 200, r.text
    new_key = r.json()["server_key"]
    assert len(new_key) >= 16
    # Everyone else is signed out, the admin keeps a session with the returned token.
    assert client.get("/api/me", headers=bob).json()["detail"] == "server_key_changed"
    assert client.get("/api/me", headers={"Authorization": f"Bearer {r.json()['access_token']}"}).status_code == 200
    assert client.post("/api/server/unlock", headers=key_header(KEY)).status_code == 403
    assert client.post("/api/server/unlock", headers=key_header(new_key)).status_code == 204
    assert register(client, "carol", key=new_key).status_code == 201


def test_server_key_survives_restart_until_env_changes(tmp_path):
    from fastapi.testclient import TestClient

    from app.db import Base
    from app.factory import create_app

    from .conftest import make_settings

    app = create_app(make_settings(tmp_path))
    Base.metadata.create_all(app.state.engine)
    with TestClient(app) as c:
        token = register(c, "admin").json()["access_token"]
        _make_admin(c)
        unlocked = _unlock(c, {"Authorization": f"Bearer {token}"})
        new_key = c.post("/api/admin/server-key", json={"password": "password123", "new_key": "panel-key-0123456789"}, headers=unlocked).json()["server_key"]
    app.state.engine.dispose()

    restarted = create_app(make_settings(tmp_path))
    assert restarted.state.server_key == new_key
    restarted.state.engine.dispose()
    # The operator edits SERVER_KEY in .env afterwards: the .env value wins again.
    edited = create_app(make_settings(tmp_path, key="edited-env-key-0123"))
    assert edited.state.server_key == "edited-env-key-0123"
    edited.state.engine.dispose()


def test_admin_password_allows_two_wrong_tries_a_minute(tmp_path):
    from fastapi.testclient import TestClient

    from app.db import Base
    from app.factory import create_app

    from .conftest import make_settings

    # RATE_LIMIT_ENABLED=false (as in the dev sandbox) does not lift the admin password limit.
    app = create_app(make_settings(tmp_path))
    Base.metadata.create_all(app.state.engine)
    now = [1000.0]
    app.state.admin_password_limiter._clock = lambda: now[0]
    with TestClient(app) as c:
        admin = {"Authorization": f"Bearer {register(c, 'admin').json()['access_token']}"}
        _make_admin(c)
        # A typo then the right password: fine (only failures count).
        assert c.post("/api/admin/unlock", json={"password": "nope"}, headers=admin).status_code == 400
        unlocked = _unlock(c, admin)
        # Second failure, on the server key change this time: the account is now blocked.
        assert c.post("/api/admin/server-key", json={"password": "nope"}, headers=unlocked).status_code == 400
        r = c.post("/api/admin/unlock", json={"password": "password123"}, headers=admin)
        assert r.status_code == 429 and int(r.headers["Retry-After"]) > 0
        assert c.post("/api/admin/server-key", json={"password": "password123"}, headers=unlocked).status_code == 429
        now[0] += 61
        _unlock(c, admin)
        actions = [e["action"] for e in c.get("/api/admin/log", headers=unlocked).json()]
        assert "unlock_failed" in actions and "server_key_failed" in actions
    app.state.engine.dispose()


def test_admin_log_keeps_one_week(client, auth):
    import time

    admin, _ = _setup(client, auth)
    now_ms = int(time.time() * 1000)
    with client.app.state.session_factory() as db:
        db.add(AdminLog(at=now_ms - 8 * 24 * 3600 * 1000, admin_username="admin", action="old", ip="1.2.3.4"))
        db.add(AdminLog(at=now_ms - 6 * 24 * 3600 * 1000, admin_username="admin", action="recent", ip="1.2.3.4"))
        db.commit()
    unlocked = _unlock(client, admin)
    actions = [e["action"] for e in client.get("/api/admin/log", headers=unlocked).json()]
    assert actions == ["unlock", "recent"]
    with client.app.state.session_factory() as db:
        assert db.scalar(select(AdminLog).where(AdminLog.action == "old")) is None


def test_cli_make_admin_and_disable(client, auth, monkeypatch, capsys):
    auth("dave")
    monkeypatch.setenv("DATABASE_URL", str(client.app.state.engine.url))
    assert cli_main(["make-admin", "dave"]) == 0
    assert cli_main(["disable-user", "dave"]) == 0
    with client.app.state.session_factory() as db:
        dave = db.scalar(select(User).where(User.username == "dave"))
        assert dave.is_admin and dave.disabled
        actions = [r.action for r in db.scalars(select(AdminLog).order_by(AdminLog.id))]
    assert actions == ["make_admin", "disable"]


def test_an_admin_cannot_take_over_another_admin(client, auth):
    admin, _ = _setup(client, auth)
    auth("other")
    _make_admin(client, "other")
    unlocked = _unlock(client, admin)
    other_id = _user_id(client, unlocked, "other")
    for path, body in (("reset-password", None), ("disable", {"disabled": True})):
        r = client.post(f"/api/admin/users/{other_id}/{path}", json=body, headers=unlocked)
        assert r.status_code == 400 and r.json()["detail"] == "target_is_admin", path
    assert login(client, "other").status_code == 200


def test_suspended_account_is_hidden_from_friends(client, auth):
    from .test_profile_friends import workout

    admin, bob = _setup(client, auth)
    client.post("/api/sync", json={"docs": [workout("w1", 1)]}, headers=bob)
    carol = auth("carol")
    assert [f["username"] for f in client.get("/api/friends", headers=carol).json()] == ["admin", "bob"]
    assert len(client.get("/api/friends/feed", headers=carol).json()) == 1

    unlocked = _unlock(client, admin)
    client.post(f"/api/admin/users/{_user_id(client, unlocked, 'bob')}/disable", json={"disabled": True}, headers=unlocked)
    assert [f["username"] for f in client.get("/api/friends", headers=carol).json()] == ["admin"]
    assert client.get("/api/friends/feed", headers=carol).json() == []
    assert client.get("/api/friends/feed?user=bob", headers=carol).json() == []
