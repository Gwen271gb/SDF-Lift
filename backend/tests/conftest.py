import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.db import Base
from app.factory import create_app

KEY = "test-server-key"
TEST_JWT_SECRET = "test-jwt-secret-0123456789abcdef-secure"


def make_settings(tmp_path, name="test.db", key=KEY, **overrides):
    return Settings(
        **{
            "jwt_secret": TEST_JWT_SECRET,
            "server_key": key,
            "database_url": f"sqlite:///{tmp_path / name}",
            "cors_origins": ["http://localhost:5173"],
            "rate_limit_enabled": False,
            **overrides,
        }
    )


@pytest.fixture
def client(tmp_path):
    app = create_app(make_settings(tmp_path))
    Base.metadata.create_all(app.state.engine)
    with TestClient(app) as c:
        yield c
    app.state.engine.dispose()


def key_header(key=KEY, **extra):
    return {"X-Server-Key": key, **extra}


def register(client, username="alice", password="password123", key=KEY, headers=None):
    return client.post(
        "/api/auth/register",
        json={"username": username, "password": password},
        headers=key_header(key, **(headers or {})),
    )


def login(client, username="alice", password="password123", key=KEY, headers=None):
    return client.post(
        "/api/auth/login",
        json={"username": username, "password": password},
        headers=key_header(key, **(headers or {})),
    )


@pytest.fixture
def auth(client):
    def make(username="alice"):
        r = register(client, username)
        assert r.status_code == 201, r.text
        return {"Authorization": f"Bearer {r.json()['access_token']}"}

    return make
