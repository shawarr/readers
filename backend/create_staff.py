"""Create or reset a staff account.

    python create_staff.py "Name" username --role admin [--password ...]

Prints a generated password when one is not supplied. There is deliberately no
self-service staff registration endpoint.
"""

import argparse
import secrets
import sys

from admin import hash_password
from database import Base, SessionLocal, engine
from models import StaffUser


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("name")
    parser.add_argument("username")
    parser.add_argument("--role", default="admin", choices=["admin", "staff"])
    parser.add_argument("--password", default=None)
    args = parser.parse_args()

    Base.metadata.create_all(bind=engine)
    password = args.password or secrets.token_urlsafe(12)

    db = SessionLocal()
    try:
        existing = db.query(StaffUser).filter_by(email=args.username).first()
        if existing:
            existing.name = args.name
            existing.role = args.role
            existing.password_hash = hash_password(password)
            existing.active = True
            action = "updated"
        else:
            db.add(
                StaffUser(
                    name=args.name,
                    email=args.username,
                    password_hash=hash_password(password),
                    role=args.role,
                    active=True,
                )
            )
            action = "created"
        db.commit()
    finally:
        db.close()

    print(f"{action} staff account")
    print(f"  username: {args.username}")
    print(f"  role:     {args.role}")
    print(f"  password: {password}")
    if not args.password:
        print("\nStore this now; it is not recoverable.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
