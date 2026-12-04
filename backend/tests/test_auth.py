import pytest
from fastapi.testclient import TestClient

from app.config import ConfigError, Settings
from app.db import Base
from app.factory import create_app
from app.rate_limit import SlidingWindowRateLimiter

from .conftest import INVITE, TEST_JWT_SECRET, register


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_register_bad_invite_rejected(client):
    assert register(client, invite="nope").status_code == 403


def test_register_duplicate_and_login_me(client):
    assert register(client).status_code == 201
    assert register(client, username="ALICE").status_code == 409
    r = client.post("/api/auth/login", json={"username": "Alice", "password": "password123"})
    assert r.status_code == 200
    token = r.json()["access_token"]
    me = client.get("/api/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200 and me.json()["username"] == "alice"


def test_login_wrong_password(client):
    register(client)
    r = client.post("/api/auth/login", json={"username": "alice", "password": "wrong-password"})
    assert r.status_code == 401


def test_me_requires_valid_token(client):
    assert client.get("/api/me").status_code == 401
    assert client.get("/api/me", headers={"Authorization": "Bearer garbage"}).status_code == 401


def test_docs_disabled_by_default_and_configurable(tmp_path):
    disabled_app = create_app(
        Settings(
            jwt_secret=TEST_JWT_SECRET,
            invite_code=INVITE,
            database_url=f"sqlite:///{tmp_path / 'docs_off.db'}",
            rate_limit_enabled=False,
        )
    )
    with TestClient(disabled_app) as c:
        assert c.get("/api/docs").status_code == 404
        assert c.get("/api/redoc").status_code == 404
        assert c.get("/api/openapi.json").status_code == 404
    disabled_app.state.engine.dispose()

    enabled_app = create_app(
        Settings(
            jwt_secret=TEST_JWT_SECRET,
            invite_code=INVITE,
            database_url=f"sqlite:///{tmp_path / 'docs_on.db'}",
            enable_docs=True,
            rate_limit_enabled=False,
        )
    )
    with TestClient(enabled_app) as c:
        assert c.get("/api/docs").status_code == 200
        assert c.get("/api/redoc").status_code == 200
        assert c.get("/api/openapi.json").status_code == 200
    enabled_app.state.engine.dispose()


def test_config_validation(monkeypatch):
    valid_secret = "k9P2mN7xQ4vR8wT1yU6zB3cF5hJ0dL2sA9eG"

    def set_env(secret, invite, **extra):
        for k in ("JWT_SECRET", "INVITE_CODE", "ENABLE_DOCS", "RATE_LIMIT_ENABLED", "RATE_LIMIT_PER_MINUTE", "RATE_LIMIT_PER_HOUR"):
            monkeypatch.delenv(k, raising=False)
        if secret is not None:
            monkeypatch.setenv("JWT_SECRET", secret)
        if invite is not None:
            monkeypatch.setenv("INVITE_CODE", invite)
        for k, v in extra.items():
            monkeypatch.setenv(k, v)

    # Short JWT_SECRET
    set_env("too-short-secret-16", "my-friends-code")
    with pytest.raises(ConfigError):
        Settings.from_env()

    # Placeholder JWT_SECRET
    set_env("change-me-to-a-long-random-string-123456", "my-friends-code")
    with pytest.raises(ConfigError):
        Settings.from_env()

    # Low-entropy repeated char JWT_SECRET
    set_env("a" * 40, "my-friends-code")
    with pytest.raises(ConfigError):
        Settings.from_env()

    # Missing or default INVITE_CODE
    set_env(valid_secret, "")
    with pytest.raises(ConfigError):
        Settings.from_env()

    set_env(valid_secret, "change-me")
    with pytest.raises(ConfigError):
        Settings.from_env()

    set_env(valid_secret, "CHANGE-ME")
    with pytest.raises(ConfigError):
        Settings.from_env()

    # Valid config + optional flags
    set_env(valid_secret, "squad-2026", ENABLE_DOCS="true", RATE_LIMIT_ENABLED="false", RATE_LIMIT_PER_MINUTE="10", RATE_LIMIT_PER_HOUR="60")
    cfg = Settings.from_env()
    assert cfg.jwt_secret == valid_secret
    assert cfg.invite_code == "squad-2026"
    assert cfg.enable_docs is True
    assert cfg.rate_limit_enabled is False
    assert cfg.rate_limit_per_minute == 10
    assert cfg.rate_limit_per_hour == 60


def test_rate_limit_auth_endpoints_and_headers(tmp_path):
    settings = Settings(
        jwt_secret=TEST_JWT_SECRET,
        invite_code=INVITE,
        database_url=f"sqlite:///{tmp_path / 'rl.db'}",
        rate_limit_enabled=True,
        rate_limit_per_minute=5,
        rate_limit_per_hour=30,
    )
    app = create_app(settings)
    Base.metadata.create_all(app.state.engine)
    with TestClient(app) as c:
        ip1 = {"X-Forwarded-For": "203.0.113.10, 10.0.0.1"}
        ip2 = {"CF-Connecting-IP": "203.0.113.20"}

        # 5 attempts allowed from ip1, 6th rejected with 429 + Retry-After
        for _ in range(5):
            r = c.post("/api/auth/login", json={"username": "nobody", "password": "wrongpassword"}, headers=ip1)
            assert r.status_code == 401
        blocked = c.post("/api/auth/login", json={"username": "nobody", "password": "wrongpassword"}, headers=ip1)
        assert blocked.status_code == 429
        assert "retry-after" in blocked.headers
        assert int(blocked.headers["retry-after"]) >= 1

        # Same first hop with a different second proxy hop still shares ip1's bucket
        blocked_same_first_hop = c.post(
            "/api/auth/register",
            json={"username": "bob", "password": "password123", "invite_code": INVITE},
            headers={"X-Forwarded-For": "203.0.113.10, 192.168.1.99"},
        )
        assert blocked_same_first_hop.status_code == 429

        # Different client IP is unaffected
        reg = c.post(
            "/api/auth/register",
            json={"username": "alice", "password": "password123", "invite_code": INVITE},
            headers=ip2,
        )
        assert reg.status_code == 201
        token = reg.json()["access_token"]

        # /api/me/password is also rate-limited (4 more attempts allowed from ip2 -> 5th hits 429)
        pw_headers = {**ip2, "Authorization": f"Bearer {token}"}
        for _ in range(4):
            r = c.post("/api/me/password", json={"current_password": "wrong", "new_password": "newpassword1"}, headers=pw_headers)
            assert r.status_code == 400
        pw_blocked = c.post("/api/me/password", json={"current_password": "wrong", "new_password": "newpassword1"}, headers=pw_headers)
        assert pw_blocked.status_code == 429
        assert int(pw_blocked.headers["retry-after"]) >= 1
    app.state.engine.dispose()


def test_rate_limiter_hourly_window():
    now = [1000.0]
    limiter = SlidingWindowRateLimiter(per_minute=2, per_hour=4, enabled=True, clock=lambda: now[0])
    assert limiter.check("1.2.3.4") is None
    assert limiter.check("1.2.3.4") is None
    assert limiter.check("1.2.3.4") is not None  # per-minute limit

    now[0] += 61.0
    assert limiter.check("1.2.3.4") is None
    assert limiter.check("1.2.3.4") is None

    now[0] += 61.0
    retry = limiter.check("1.2.3.4")
    assert retry is not None and retry > 3400  # per-hour limit

    now[0] += 3600.0
    assert limiter.check("1.2.3.4") is None


def test_cors_allows_capacitor_android_origin(tmp_path):
    app = create_app(
        Settings(
            jwt_secret=TEST_JWT_SECRET,
            invite_code=INVITE,
            database_url=f"sqlite:///{tmp_path / 'cors.db'}",
            cors_origins=["https://localhost"],
            rate_limit_enabled=False,
        )
    )
    with TestClient(app) as c:
        preflight = c.options(
            "/api/auth/login",
            headers={
                "Origin": "https://localhost",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "Authorization, Content-Type",
            },
        )
        assert preflight.status_code == 200
        assert preflight.headers.get("access-control-allow-origin") == "https://localhost"

        health = c.get("/api/health", headers={"Origin": "https://localhost"})
        assert health.status_code == 200
        assert health.headers.get("access-control-allow-origin") == "https://localhost"

        blocked = c.get("/api/health", headers={"Origin": "https://evil.example"})
        assert blocked.status_code == 200
        assert "access-control-allow-origin" not in blocked.headers
    app.state.engine.dispose()
