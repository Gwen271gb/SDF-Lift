"""Admin CLI, run on the server: python -m app.cli <command>.

The admin role can only be granted here (shell access to the server), never through the API.
"""
from __future__ import annotations

import argparse
import os
import secrets
import sys
import time

from sqlalchemy import func, select
from sqlalchemy.orm import Session, sessionmaker

from .admin import prune_admin_log
from .config import DEFAULT_DATABASE_URL, Settings
from .db import make_engine
from .models import AdminLog, User
from .security import hash_password
from .serverkey import clear_server_key, resolve_server_key

CLI_ACTOR = "(server)"


def _log(db: Session, action: str, target: str | None = None) -> None:
    prune_admin_log(db)
    db.add(AdminLog(at=int(time.time() * 1000), admin_username=CLI_ACTOR, action=action, target=target, ip=None))


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="python -m app.cli", description="Motion server admin tools")
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("list-users", help="list accounts")
    for name, help_ in (
        ("reset-password", "set a random temporary password"),
        ("make-admin", "give the admin role (admin panel in the app)"),
        ("remove-admin", "remove the admin role"),
        ("disable-user", "suspend an account (cannot sign in, data kept)"),
        ("enable-user", "reactivate a suspended account"),
    ):
        sub.add_parser(name, help=help_).add_argument("username")
    dp = sub.add_parser("delete-user", help="delete an account and all its data")
    dp.add_argument("username")
    dp.add_argument("--yes", action="store_true", help="confirm deletion")
    sk = sub.add_parser("server-key", help="show the server key in effect, or drop the one set in the app")
    sk.add_argument("--reset", action="store_true", help="go back to SERVER_KEY from .env")
    args = p.parse_args(argv)

    engine = make_engine(os.environ.get("DATABASE_URL", "").strip() or DEFAULT_DATABASE_URL)
    with sessionmaker(engine, expire_on_commit=False)() as db:
        if args.cmd == "list-users":
            for u in db.scalars(select(User).order_by(User.id)):
                flags = ",".join(f for f, on in (("admin", u.is_admin), ("disabled", u.disabled)) if on) or "-"
                print(f"{u.id}\t{u.username}\t{u.display_name or '-'}\t{flags}")
            return 0
        if args.cmd == "server-key":
            settings = Settings.from_env()
            if args.reset:
                found = clear_server_key(db)
                if found:
                    _log(db, "server_key_reset")
                db.commit()
                print("Back to SERVER_KEY from .env: restart the API (docker compose restart api)."
                      if found else "No key set from the app: SERVER_KEY from .env is in effect.")
                return 0
            key = resolve_server_key(db, settings)
            origin = "set from the app" if key != settings.server_key else "SERVER_KEY from .env"
            print(f"Server key in effect ({origin}): {key}")
            return 0

        user = db.scalar(select(User).where(User.username == args.username.lower()))
        if user is None:
            print(f"No such user: {args.username}", file=sys.stderr)
            return 1
        if args.cmd == "reset-password":
            temp = secrets.token_urlsafe(9)
            user.password_hash = hash_password(temp)
            user.token_version = (user.token_version or 0) + 1
            _log(db, "reset_password", user.username)
            db.commit()
            print(f"Temporary password for {user.username}: {temp}")
            return 0
        if args.cmd in ("make-admin", "remove-admin"):
            make = args.cmd == "make-admin"
            if not make and user.is_admin:
                admins = db.scalar(select(func.count()).select_from(User).where(User.is_admin.is_(True))) or 0
                if admins <= 1:
                    print("Warning: this was the last admin (the panel is hidden until you run make-admin again).")
            user.is_admin = make
            _log(db, args.cmd.replace("-", "_"), user.username)
            db.commit()
            print(f"{user.username}: admin={'yes' if make else 'no'}")
            return 0
        if args.cmd in ("disable-user", "enable-user"):
            disable = args.cmd == "disable-user"
            user.disabled = disable
            if disable:
                user.token_version = (user.token_version or 0) + 1
            _log(db, "disable" if disable else "enable", user.username)
            db.commit()
            print(f"{user.username}: {'suspended' if disable else 'active'}")
            return 0
        if not args.yes:
            print("Refusing to delete without --yes", file=sys.stderr)
            return 2
        _log(db, "delete", user.username)
        db.delete(user)
        db.commit()
        print(f"Deleted {user.username}")
        return 0


if __name__ == "__main__":
    raise SystemExit(main())
