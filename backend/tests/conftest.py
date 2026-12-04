import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.db import Base
from app.factory import create_app

INVITE = "test-invite"
TEST_JWT_SECRET = "test-jwt-secret-0123456789abcdef-secure"


@pytest.fixture
def client(tmp_path):
    settings = Settings(
        jwt_secret=TEST_JWT_SECRET,
        invite_code=INVITE,
        database_url=f"sqlite:///{tmp_path / 'test.db'}",
        cors_origins=["http://localhost:5173"],
        rate_limit_enabled=False,
    )
    app = create_app(settings)
    Base.metadata.create_all(app.state.engine)
    with TestClient(app) as c:
        yield c
    app.state.engine.dispose()


def register(client, username="alice", password="password123", invite=INVITE):
    return client.post("/api/auth/register", json={"username": username, "password": password, "invite_code": invite})


@pytest.fixture
def auth(client):
    def make(username="alice"):
        r = register(client, username)
        assert r.status_code == 201, r.text
        return {"Authorization": f"Bearer {r.json()['access_token']}"}

    return make