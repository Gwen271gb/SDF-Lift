from fastapi.testclient import TestClient

from app.db import Base
from app.factory import create_app
from app.security import create_token

from .conftest import TEST_JWT_SECRET, key_header, login, make_settings, register


def test_server_info_is_public(client):
    r = client.get("/api/server/info")
    assert r.status_code == 200
    assert r.json()["app"] == "motion"
    assert r.json()["api_version"] >= 2


def test_unlock_checks_the_key(client):
    assert client.post("/api/server/unlock", headers=key_header()).status_code == 204
    assert client.post("/api/server/unlock", headers=key_header("wrong")).status_code == 403
    assert client.post("/api/server/unlock").status_code == 403


def test_login_and_register_require_the_key(client):
    assert register(client).status_code == 201
    assert login(client).status_code == 200
    assert login(client, key="wrong").status_code == 403
    no_key = client.post("/api/auth/login", json={"username": "alice", "password": "password123"})
    assert no_key.status_code == 403
    no_key = client.post("/api/auth/register", json={"username": "bob", "password": "password123"})
    assert no_key.status_code == 403


def test_changing_the_key_signs_everyone_out(tmp_path):
    first = create_app(make_settings(tmp_path, name="shared.db"))
    Base.metadata.create_all(first.state.engine)
    with TestClient(first) as c:
        token = register(c).json()["access_token"]
        assert c.get("/api/me", headers={"Authorization": f"Bearer {token}"}).status_code == 200
    first.state.engine.dispose()

    rotated = create_app(make_settings(tmp_path, name="shared.db", key="brand-new-key"))
    with TestClient(rotated) as c:
        r = c.get("/api/me", headers={"Authorization": f"Bearer {token}"})
        assert r.status_code == 401
        assert r.json()["detail"] == "server_key_changed"
        # Old key no longer works, new key does, and the new token is accepted.
        assert login(c).status_code == 403
        new_token = login(c, key="brand-new-key").json()["access_token"]
        assert c.get("/api/me", headers={"Authorization": f"Bearer {new_token}"}).status_code == 200
    rotated.state.engine.dispose()


def test_token_without_key_fingerprint_is_refused(client):
    register(client)
    legacy = create_token(1, TEST_JWT_SECRET, 3600, 0)  # issued before this feature
    r = client.get("/api/me", headers={"Authorization": f"Bearer {legacy}"})
    assert r.status_code == 401
    assert r.json()["detail"] == "server_key_changed"


def test_cors_allows_server_key_header(tmp_path):
    app = create_app(make_settings(tmp_path, name="cors.db", cors_origins=["https://localhost"]))
    with TestClient(app) as c:
        r = c.options(
            "/api/server/unlock",
            headers={
                "Origin": "https://localhost",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "X-Server-Key",
            },
        )
        assert r.status_code == 200
    app.state.engine.dispose()
