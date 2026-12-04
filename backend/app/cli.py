"""Admin CLI: python -m app.cli {list-users,reset-password,delete-user}."""
from __future__ import annotations

import argparse
import secrets
import sys

from sqlalchemy import select
from sqlalchemy.orm import sessionmaker

from .config import DEFAULT_DATABASE_URL
from .db import make_engine
from .models import User
from .security import hash_password
import os


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="python -m app.cli", description="SDF Lift admin tools")
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("list-users", help="list accounts")
    rp = sub.add_parser("reset-password", help="set a random temporary password")
    rp.add_argument("username")
    dp = sub.add_parser("delete-user", help="delete an account and all its data")
    dp.add_argument("username")
    dp.add_argument("--yes", action="store_true", help="confirm deletion")
    args = p.parse_args(argv)

    engine = make_engine(os.environ.get("DATABASE_URL", "").strip() or DEFAULT_DATABASE_URL)
    with sessionmaker(engine, expire_on_commit=False)() as db:
        if args.cmd == "list-users":
            for u in db.scalars(select(User).order_by(User.id)):
                print(f"{u.id}\t{u.username}\t{u.display_name or '-'}\tshare={u.share_with_friends}")
            return 0
        user = db.scalar(select(User).where(User.username == args.username.lower()))
        if user is None:
            print(f"No such user: {args.username}", file=sys.stderr)
            return 1
        if args.cmd == "reset-password":
            temp = secrets.token_urlsafe(9)
            user.password_hash = hash_password(temp)
            user.token_version = (user.token_version or 0) + 1
            db.commit()
            print(f"Temporary password for {user.username}: {temp}")
            return 0
        if not args.yes:
            print("Refusing to delete without --yes", file=sys.stderr)
            return 2
        db.delete(user)
        db.commit()
        print(f"Deleted {user.username}")
        return 0


if __name__ == "__main__":
    raise SystemExit(main())
