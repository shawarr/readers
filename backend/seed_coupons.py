"""Seed the demo coupon codes the storefront advertises. Idempotent."""

from database import Base, SessionLocal, engine
from models import Coupon

COUPONS = [
    {
        "code": "READERS10",
        "description": "10% off your order",
        "discount_type": "percent",
        "value": 10.0,
        "min_subtotal": 0.0,
    },
    {
        "code": "BOOKTOK5",
        "description": "5 JOD off orders over 30 JOD",
        "discount_type": "fixed",
        "value": 5.0,
        "min_subtotal": 30.0,
    },
    {
        "code": "WELCOME15",
        "description": "15% off orders over 50 JOD",
        "discount_type": "percent",
        "value": 15.0,
        "min_subtotal": 50.0,
    },
]


def seed() -> int:
    # The coupons table may not exist yet when this runs ahead of the app.
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    added = 0
    try:
        for spec in COUPONS:
            if not db.query(Coupon).filter_by(code=spec["code"]).first():
                db.add(Coupon(active=True, **spec))
                added += 1
        db.commit()
    finally:
        db.close()
    return added


if __name__ == "__main__":
    print(f"seed_coupons: added {seed()} coupon(s)")
