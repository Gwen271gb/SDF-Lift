import base64
import struct

from app.schemas import MAX_AVATAR_BYTES

# Minimal valid 16x16 JPEG (SOF0) and PNG (IHDR) headers so dimension checks pass.
_SOF0 = struct.pack(">BHHB", 8, 16, 16, 3)
JPEG = b"\xff\xd8\xff\xc0" + struct.pack(">H", len(_SOF0) + 2) + _SOF0 + b"\xff\xd9"
_IHDR = struct.pack(">IIBBBBB", 16, 16, 8, 2, 0, 0, 0)
PNG = b"\x89PNG\r\n\x1a\n" + struct.pack(">I", len(_IHDR)) + b"IHDR" + _IHDR + b"\x00\x00\x00\x00"


def data_url(data: bytes, mime: str = "image/jpeg") -> str:
    return f"data:{mime};base64,{base64.b64encode(data).decode()}"


def test_set_get_delete_avatar(client, auth):
    h = auth("alice")
    assert client.get("/api/me", headers=h).json()["avatar_version"] is None
    assert client.get("/api/users/alice/avatar", headers=h).status_code == 404

    r = client.put("/api/me/avatar", headers=h, json={"image": data_url(JPEG)})
    assert r.status_code == 200, r.text
    v1 = r.json()["avatar_version"]
    assert isinstance(v1, int) and client.get("/api/me", headers=h).json()["avatar_version"] == v1

    got = client.get("/api/users/ALICE/avatar", headers=h).json()
    assert got == {"image": data_url(JPEG), "version": v1}

    # A new picture always gets a newer version (apps refetch on change).
    v2 = client.put("/api/me/avatar", headers=h, json={"image": data_url(PNG, "image/png")}).json()["avatar_version"]
    assert v2 > v1
    assert client.get("/api/users/alice/avatar", headers=h).json()["image"].startswith("data:image/png;base64,")

    assert client.delete("/api/me/avatar", headers=h).json()["avatar_version"] is None
    assert client.get("/api/users/alice/avatar", headers=h).status_code == 404


def test_avatar_visible_to_friends_with_versions(client, auth):
    a = auth("alice")
    b = auth("bob")
    v = client.put("/api/me/avatar", headers=a, json={"image": data_url(JPEG)}).json()["avatar_version"]
    friends = client.get("/api/friends", headers=b).json()
    assert [(f["username"], f["avatar_version"]) for f in friends] == [("alice", v)]
    assert client.get("/api/users/alice/avatar", headers=b).status_code == 200

    # Not shared with friends: hidden, like in the friends list (still visible to herself).
    client.patch("/api/me", headers=a, json={"share_with_friends": False})
    assert client.get("/api/users/alice/avatar", headers=b).status_code == 404
    assert client.get("/api/users/alice/avatar", headers=a).status_code == 200
    assert client.get("/api/users/nobody/avatar", headers=b).status_code == 404


def test_avatar_rejects_bad_images(client, auth):
    h = auth("alice")
    bad = [
        "https://example.com/a.jpg",
        "data:image/svg+xml;base64," + base64.b64encode(b"<svg/>").decode(),
        "data:image/jpeg;base64,not*base64",
        data_url(PNG, "image/jpeg"),  # content does not match the type
    ]
    for image in bad:
        assert client.put("/api/me/avatar", headers=h, json={"image": image}).status_code == 422, image
    too_big = data_url(b"\xff\xd8\xff" + b"\x00" * MAX_AVATAR_BYTES)
    assert client.put("/api/me/avatar", headers=h, json={"image": too_big}).status_code in (413, 422)
    assert client.get("/api/me", headers=h).json()["avatar_version"] is None
    assert client.put("/api/me/avatar", json={"image": data_url(JPEG)}).status_code == 401


def test_avatar_deleted_with_account(client, auth):
    from sqlalchemy import select
    from sqlalchemy.orm import Session

    from app.models import Avatar, User

    h = auth("alice")
    client.put("/api/me/avatar", headers=h, json={"image": data_url(JPEG)})
    with Session(client.app.state.engine) as db:
        db.delete(db.scalar(select(User).where(User.username == "alice")))
        db.commit()
        assert db.scalars(select(Avatar)).all() == []
