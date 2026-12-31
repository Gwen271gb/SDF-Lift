from __future__ import annotations

import base64
import struct

from fastapi.testclient import TestClient

from app.config import Settings
from app.db import Base
from app.factory import create_app


def _make_png(width: int, height: int) -> str:
    """Minimal PNG header with arbitrary IHDR dimensions (simulates a decompression bomb)."""
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    raw = b"\x89PNG\r\n\x1a\n" + struct.pack(">I", len(ihdr)) + b"IHDR" + ihdr + b"\x00\x00\x00\x00"
    return "data:image/png;base64," + base64.b64encode(raw).decode()


def _make_jpeg(width: int, height: int) -> str:
    """Minimal JPEG with SOF0 dimensions."""
    sof0 = struct.pack(">BHHB", 8, height, width, 3)
    raw = b"\xff\xd8\xff\xc0" + struct.pack(">H", len(sof0) + 2) + sof0 + b"\xff\xd9"
    return "data:image/jpeg;base64," + base64.b64encode(raw).decode()


def _limited_client(tmp_path) -> TestClient:
    settings = Settings(
        jwt_secret="x" * 40,
        server_key="super-secret-server-key-1234",
        database_url=f"sqlite:///{tmp_path / 'audit.db'}",
        rate_limit_enabled=True,
        rate_limit_per_minute=3,
        rate_limit_per_hour=10,
    )
    app = create_app(settings)
    Base.metadata.create_all(app.state.engine)
    return TestClient(app)


def test_xff_spoofing_cannot_bypass_rate_limit(tmp_path):
    """Leading X-Forwarded-For values sent by an external client must be ignored;
    only the last hop appended by the reverse proxy counts."""
    c = _limited_client(tmp_path)
    real_ip = "203.0.113.50"
    for i in range(3):
        r = c.post(
            "/api/server/unlock",
            headers={
                "X-Server-Key": "wrong-key",
                "X-Forwarded-For": f"10.0.0.{i + 1}, {real_ip}",
            },
        )
        assert r.status_code == 403
    # 4th attempt with yet another spoofed leading IP + forged CF-Connecting-IP must still be blocked
    r = c.post(
        "/api/server/unlock",
        headers={
            "X-Server-Key": "wrong-key",
            "X-Forwarded-For": f"127.0.0.1, {real_ip}",
            "CF-Connecting-IP": "198.51.100.99",
        },
    )
    assert r.status_code == 429


def test_cf_connecting_ip_honored_only_when_last_hop_is_loopback(tmp_path):
    c = _limited_client(tmp_path)
    for _ in range(3):
        r = c.post(
            "/api/server/unlock",
            headers={
                "X-Server-Key": "wrong-key",
                "X-Forwarded-For": "127.0.0.1",
                "CF-Connecting-IP": "198.51.100.7",
            },
        )
        assert r.status_code == 403
    # Same CF IP -> 429
    r = c.post(
        "/api/server/unlock",
        headers={
            "X-Server-Key": "wrong-key",
            "X-Forwarded-For": "127.0.0.1",
            "CF-Connecting-IP": "198.51.100.7",
        },
    )
    assert r.status_code == 429
    # Different CF IP behind local cloudflared -> still allowed
    r2 = c.post(
        "/api/server/unlock",
        headers={
            "X-Server-Key": "wrong-key",
            "X-Forwarded-For": "127.0.0.1",
            "CF-Connecting-IP": "198.51.100.8",
        },
    )
    assert r2.status_code == 403


def test_avatar_decompression_bomb_rejected(client, auth):
    h = auth("alice")
    # 10000x10000 PNG (< 1 KB compressed) -> rejected
    r = client.put("/api/me/avatar", json={"image": _make_png(10000, 10000)}, headers=h)
    assert r.status_code == 422
    # 4096x4096 JPEG -> rejected
    r2 = client.put("/api/me/avatar", json={"image": _make_jpeg(4096, 4096)}, headers=h)
    assert r2.status_code == 422
    # Valid 256x256 PNG -> accepted
    r3 = client.put("/api/me/avatar", json={"image": _make_png(256, 256)}, headers=h)
    assert r3.status_code == 200


def test_phantom_tombstones_do_not_bloat_database(client, auth):
    """Pushing deleted=True for ids that never existed must not create DB rows."""
    h = auth("alice")
    batch = [
        {"kind": "workout_log", "id": f"ghost-{i}", "updated_at": 1000 + i, "deleted": True}
        for i in range(100)
    ]
    r = client.post("/api/sync", json={"docs": batch}, headers=h)
    assert r.status_code == 200
    assert len(r.json()["accepted"]) == 100
    pulled = client.get("/api/sync", params={"since": 0}, headers=h).json()["docs"]
    assert pulled == []


def test_chunked_oversized_body_returns_413_json(client):
    """Streaming body without Content-Length exceeding small_bytes must return 413 JSON, not 500."""
    def gen():
        chunk = b"a" * 65536
        for _ in range(12):  # 768 KB > 512 KB small_bytes
            yield chunk

    r = client.post("/api/auth/login", content=gen(), headers={"Content-Type": "application/json"})
    assert r.status_code == 413
    assert r.json()["detail"] == "Request body too large"


def test_security_headers_present_on_api_responses(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.headers.get("cache-control") == "no-store"
    assert r.headers.get("x-content-type-options") == "nosniff"
    assert r.headers.get("x-frame-options") == "DENY"
    assert r.headers.get("referrer-policy") == "no-referrer"
    assert "default-src 'none'" in (r.headers.get("content-security-policy") or "")


def test_idor_private_user_hidden_from_friends_and_avatar(client, auth):
    h_alice = auth("alice")
    h_bob = auth("bobby")
    # Bob uploads an avatar and a workout, then opts out of sharing
    assert client.put("/api/me/avatar", json={"image": _make_png(128, 128)}, headers=h_bob).status_code == 200
    assert client.patch("/api/me", json={"share_with_friends": False}, headers=h_bob).status_code == 200
    # Alice cannot read Bob's avatar or see him in friends / feed (even with uppercase username)
    assert client.get("/api/users/bobby/avatar", headers=h_alice).status_code == 404
    assert client.get("/api/users/BOBBY/avatar", headers=h_alice).status_code == 404
    assert client.get("/api/friends", headers=h_alice).json() == []
    assert client.get("/api/friends/feed", params={"user": "BOBBY"}, headers=h_alice).json() == []


def test_session_token_cannot_be_used_as_admin_token(client, auth):
    h = auth("alice")
    token = h["Authorization"].split(" ", 1)[1]
    r = client.get("/api/admin/users", headers={**h, "X-Admin-Token": token})
    assert r.status_code == 403


def test_validation_error_does_not_echo_sensitive_input(client):
    from tests.conftest import KEY

    secret_pw = "MySuperSecretPassword!999"
    r = client.post(
        "/api/auth/register",
        json={"username": "x", "password": secret_pw},  # username too short -> 422
        headers={"X-Server-Key": KEY},
    )
    assert r.status_code == 422
    assert secret_pw not in r.text


def test_admin_server_key_endpoint_is_rate_limited(tmp_path):
    """POST /api/admin/server-key must be protected by the auth rate limiter as well as admin password limiter."""
    c = _limited_client(tmp_path)
    ip = {"X-Forwarded-For": "198.51.100.42"}
    for _ in range(3):
        r = c.post(
            "/api/admin/server-key",
            json={"current_password": "wrong", "new_key": "new-key-0123456789"},
            headers=ip,
        )
        assert r.status_code == 401
    blocked = c.post(
        "/api/admin/server-key",
        json={"current_password": "wrong", "new_key": "new-key-0123456789"},
        headers=ip,
    )
    assert blocked.status_code == 429


def test_get_sync_cannot_send_32mb_body(client, auth):
    """Only POST /api/sync gets the 32 MB body limit; GET /api/sync stays capped at small_bytes."""
    h = auth("alice")
    r = client.request(
        "GET",
        "/api/sync",
        headers={**h, "Content-Length": str(1024 * 1024)},
    )
    assert r.status_code == 413


def test_create_delete_loop_bounded_by_total_row_quota(client, auth, monkeypatch):
    """Creating and deleting distinct ids in a loop must hit quota instead of bloating SQLite with tombstones."""
    import app.routes as routes

    monkeypatch.setattr(routes, "MAX_TOTAL_ROWS_PER_USER", 4)
    h = auth("alice")
    # Create 4 docs then delete them: 0 live docs, 4 tombstone rows
    create_batch = [
        {"kind": "workout_log", "id": f"d-{i}", "updated_at": 1000, "deleted": False, "data": {"x": i}}
        for i in range(4)
    ]
    assert len(client.post("/api/sync", json={"docs": create_batch}, headers=h).json()["accepted"]) == 4
    del_batch = [{"kind": "workout_log", "id": f"d-{i}", "updated_at": 2000, "deleted": True} for i in range(4)]
    assert len(client.post("/api/sync", json={"docs": del_batch}, headers=h).json()["accepted"]) == 4
    # A 5th distinct id must now be rejected with quota
    r = client.post(
        "/api/sync",
        json={"docs": [{"kind": "workout_log", "id": "d-5", "updated_at": 3000, "deleted": False, "data": {}}]},
        headers=h,
    )
    assert r.status_code == 200
    assert r.json()["rejected"] == [{"kind": "workout_log", "id": "d-5", "reason": "quota"}]


def test_jwt_alg_none_and_forged_signature_rejected(client, auth):
    import json

    h = auth("alice")
    # alg: none unsigned JWT
    hdr = base64.urlsafe_b64encode(json.dumps({"alg": "none", "typ": "JWT"}).encode()).rstrip(b"=").decode()
    pay = base64.urlsafe_b64encode(
        json.dumps({"sub": "1", "tv": 0, "kh": "", "exp": 9999999999}).encode()
    ).rstrip(b"=").decode()
    alg_none = f"{hdr}.{pay}."
    assert client.get("/api/me", headers={"Authorization": f"Bearer {alg_none}"}).status_code == 401
    # Tampered signature on a real token
    real = h["Authorization"].split(" ", 1)[1]
    parts = real.split(".")
    tampered = f"{parts[0]}.{parts[1]}.{'A' * len(parts[2])}"
    assert client.get("/api/me", headers={"Authorization": f"Bearer {tampered}"}).status_code == 401
