"""Staff-facing admin API.

Mounted under /api/admin. Authentication is deliberately separate from the
storefront: its own table, its own cookie, and no path by which a customer
session can be accepted here.
"""

import os
import secrets
from datetime import datetime, timedelta

import bcrypt
from fastapi import APIRouter, Cookie, Depends, HTTPException, Query, Response
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

import admin_schemas as s
import models
import notifications
from database import get_db

router = APIRouter(prefix="/api/admin", tags=["admin"])

ADMIN_COOKIE = "staff_session"
COOKIE_SECURE = os.environ.get("COOKIE_SECURE", "1") != "0"
# Shorter than the 30-day customer session: an admin cookie is worth much more.
STAFF_SESSION_TTL = timedelta(hours=12)

ORDER_STATUSES = ["placed", "confirmed", "ready", "out_for_delivery", "completed", "cancelled"]

SPECIAL_REQUEST_STATUSES = ["new", "sourcing", "found", "unavailable", "closed"]
# What still needs a human. Unlike orders these move freely, because sourcing a
# book often loops back, so there is no transition table, just an "open" set.
OPEN_SPECIAL_REQUEST_STATUSES = ["new", "sourcing", "found"]

# Which transitions are legal. Orders move forward, or get cancelled, and a
# completed order is terminal so it cannot be quietly reopened.
ALLOWED_TRANSITIONS = {
    "placed": {"confirmed", "cancelled"},
    "confirmed": {"ready", "cancelled"},
    "ready": {"out_for_delivery", "cancelled"},
    "out_for_delivery": {"completed", "cancelled"},
    "completed": set(),
    "cancelled": set(),
}


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode()[:72], bcrypt.gensalt()).decode()


def verify_password(password: str, password_hash: str) -> bool:
    return bcrypt.checkpw(password.encode()[:72], password_hash.encode())


def get_staff(
    db: Session = Depends(get_db), staff_session: str | None = Cookie(default=None)
) -> models.StaffUser | None:
    if not staff_session:
        return None
    session = db.query(models.StaffSession).filter_by(token=staff_session).first()
    if not session:
        return None
    if session.created_at and datetime.utcnow() - session.created_at > STAFF_SESSION_TTL:
        db.delete(session)
        db.commit()
        return None
    staff = db.query(models.StaffUser).filter_by(id=session.staff_id).first()
    if not staff or not staff.active:
        return None
    return staff


def require_staff(staff: models.StaffUser | None = Depends(get_staff)) -> models.StaffUser:
    if not staff:
        raise HTTPException(401, "Staff login required")
    return staff


def require_admin(staff: models.StaffUser = Depends(require_staff)) -> models.StaffUser:
    if staff.role != "admin":
        raise HTTPException(403, "Administrator access required")
    return staff


def audit(db: Session, staff: models.StaffUser, action: str, entity_type: str, entity_id, detail: str = None):
    db.add(
        models.AuditLog(
            staff_id=staff.id,
            staff_name=staff.name,
            action=action,
            entity_type=entity_type,
            entity_id=str(entity_id),
            detail=detail,
        )
    )


def paginate(query, page: int, page_size: int):
    total = query.count()
    pages = max((total + page_size - 1) // page_size, 1)
    items = query.offset((page - 1) * page_size).limit(page_size).all()
    return items, total, pages


# ---------- auth ----------


@router.post("/auth/login", response_model=s.StaffOut)
def staff_login(body: s.StaffLogin, response: Response, db: Session = Depends(get_db)):
    staff = db.query(models.StaffUser).filter_by(email=body.username).first()
    if not staff or not staff.active or not verify_password(body.password, staff.password_hash):
        raise HTTPException(401, "Invalid email or password")

    token = secrets.token_hex(32)
    db.add(models.StaffSession(token=token, staff_id=staff.id))
    staff.last_login_at = datetime.utcnow()
    db.commit()

    response.set_cookie(
        ADMIN_COOKIE,
        token,
        max_age=int(STAFF_SESSION_TTL.total_seconds()),
        httponly=True,
        samesite="lax",
        secure=COOKIE_SECURE,
        path="/",
    )
    return staff


@router.post("/auth/logout")
def staff_logout(
    response: Response, db: Session = Depends(get_db), staff_session: str | None = Cookie(default=None)
):
    if staff_session:
        db.query(models.StaffSession).filter_by(token=staff_session).delete()
        db.commit()
    response.delete_cookie(ADMIN_COOKIE)
    return {"ok": True}


@router.get("/auth/me", response_model=s.StaffOut)
def staff_me(staff: models.StaffUser = Depends(require_staff)):
    return staff


@router.get("/staff", response_model=list[s.StaffOut])
def list_staff(db: Session = Depends(get_db), _: models.StaffUser = Depends(require_admin)):
    return db.query(models.StaffUser).order_by(models.StaffUser.id).all()


@router.post("/staff", response_model=s.StaffOut, status_code=201)
def create_staff(
    body: s.StaffCreate, db: Session = Depends(get_db), admin: models.StaffUser = Depends(require_admin)
):
    if body.role not in ("admin", "staff"):
        raise HTTPException(400, "Unknown role")
    if db.query(models.StaffUser).filter_by(email=body.username).first():
        raise HTTPException(400, "That username is already taken")
    member = models.StaffUser(
        name=body.name, email=body.username, password_hash=hash_password(body.password), role=body.role
    )
    db.add(member)
    db.flush()
    audit(db, admin, "create", "staff", member.id, f"role={body.role}")
    db.commit()
    db.refresh(member)
    return member


# ---------- dashboard ----------


@router.get("/dashboard", response_model=s.DashboardOut)
def dashboard(db: Session = Depends(get_db), _: models.StaffUser = Depends(require_staff)):
    now = datetime.utcnow()
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    week = now - timedelta(days=7)

    orders = db.query(models.Order)
    revenue = (
        db.query(func.coalesce(func.sum(models.Order.total), 0.0))
        .filter(models.Order.created_at >= week, models.Order.status != "cancelled")
        .scalar()
    )

    breakdown = {
        status: db.query(models.Order).filter_by(status=status).count() for status in ORDER_STATUSES
    }

    return s.DashboardOut(
        orders_today=orders.filter(models.Order.created_at >= today).count(),
        orders_week=orders.filter(models.Order.created_at >= week).count(),
        revenue_week=round(float(revenue or 0), 2),
        # "Pending" = anything still needing staff action.
        pending_orders=db.query(models.Order)
        .filter(models.Order.status.in_(["placed", "confirmed", "ready"]))
        .count(),
        pending_reviews=db.query(models.Review).filter_by(approved=False).count(),
        pending_special_requests=db.query(models.SpecialRequest)
        .filter(models.SpecialRequest.status.in_(OPEN_SPECIAL_REQUEST_STATUSES))
        .count(),
        unread_messages=db.query(models.ContactMessage).count(),
        out_of_stock=db.query(models.Product)
        .filter(models.Product.status.is_(True), models.Product.quantity <= 0)
        .count(),
        low_stock=db.query(models.Product)
        .filter(models.Product.status.is_(True), models.Product.quantity > 0, models.Product.quantity <= 5)
        .count(),
        newsletter_subscribers=db.query(models.NewsletterSubscriber).count(),
        status_breakdown=breakdown,
    )


# ---------- orders ----------


def _order_out(order: models.Order) -> s.AdminOrderOut:
    data = s.AdminOrderOut.model_validate(order)
    data.item_count = sum(i.qty for i in order.items)
    data.has_special_requests = bool((order.special_requests or "").strip())
    return data


def _order_detail(db: Session, order: models.Order) -> s.AdminOrderDetailOut:
    data = s.AdminOrderDetailOut.model_validate(order)
    data.item_count = sum(i.qty for i in order.items)
    data.has_special_requests = bool((order.special_requests or "").strip())

    # Join each line back to the catalogue so the picker sees ISBN, author and
    # what is currently on the shelf without opening the product page.
    product_ids = [i.product_id for i in order.items if i.product_id]
    catalogue = {
        p.id: p
        for p in (
            db.query(models.Product).filter(models.Product.id.in_(product_ids)).all()
            if product_ids
            else []
        )
    }
    items = []
    for line in order.items:
        row = s.AdminOrderItemOut.model_validate(line)
        product = catalogue.get(line.product_id)
        if product:
            row.isbn = product.isbn
            row.author = product.author
            row.image_url = product.image_url
            row.current_quantity = product.quantity
        items.append(row)
    data.items = items

    # Everything staff have done to this order, oldest first so it reads as a story.
    data.history = [
        s.OrderHistoryOut.model_validate(entry)
        for entry in db.query(models.AuditLog)
        .filter_by(entity_type="order", entity_id=str(order.id))
        .order_by(models.AuditLog.created_at.asc())
        .all()
    ]

    # Lifetime value for this customer, matched on account where there is one and
    # otherwise on email, since guests place most orders.
    if order.user_id:
        history_filter = models.Order.user_id == order.user_id
    elif order.email:
        history_filter = models.Order.email == order.email
    else:
        history_filter = None

    if history_filter is not None:
        stats = (
            db.query(func.count(models.Order.id), func.coalesce(func.sum(models.Order.total), 0.0))
            .filter(history_filter, models.Order.status != "cancelled")
            .one()
        )
        data.customer_order_count = int(stats[0] or 0)
        data.customer_total_spent = round(float(stats[1] or 0), 2)

    return data


@router.get("/orders", response_model=s.AdminOrderListOut)
def list_orders(
    status: str | None = None,
    search: str | None = None,
    page: int = 1,
    page_size: int = Query(default=25, le=100),
    db: Session = Depends(get_db),
    _: models.StaffUser = Depends(require_staff),
):
    page = max(page, 1)
    q = db.query(models.Order)

    if status:
        if status not in ORDER_STATUSES:
            raise HTTPException(400, "Unknown status")
        q = q.filter(models.Order.status == status)

    if search:
        term = search.strip().replace("%", "\\%").replace("_", "\\_")
        like = f"%{term}%"
        conditions = [
            models.Order.email.like(like, escape="\\"),
            models.Order.telephone.like(like, escape="\\"),
            models.Order.first_name.like(like, escape="\\"),
            models.Order.last_name.like(like, escape="\\"),
        ]
        # A bare number is almost always an order ID.
        if term.isdigit():
            conditions.append(models.Order.id == int(term))
        q = q.filter(or_(*conditions))

    q = q.order_by(models.Order.created_at.desc())
    items, total, pages = paginate(q, page, page_size)
    return s.AdminOrderListOut(
        items=[_order_out(o) for o in items], total=total, page=page, pages=pages
    )


@router.get("/orders/{order_id}", response_model=s.AdminOrderDetailOut)
def get_order(
    order_id: int, db: Session = Depends(get_db), _: models.StaffUser = Depends(require_staff)
):
    order = db.query(models.Order).filter_by(id=order_id).first()
    if not order:
        raise HTTPException(404, "Order not found")
    return _order_detail(db, order)


@router.patch("/orders/{order_id}/status", response_model=s.AdminOrderDetailOut)
def update_order_status(
    order_id: int,
    body: s.OrderStatusIn,
    db: Session = Depends(get_db),
    staff: models.StaffUser = Depends(require_staff),
):
    order = db.query(models.Order).filter_by(id=order_id).first()
    if not order:
        raise HTTPException(404, "Order not found")
    if body.status not in ORDER_STATUSES:
        raise HTTPException(400, "Unknown status")

    current = order.status or "placed"
    if body.status == current:
        raise HTTPException(400, f"Order is already {current}")
    if body.status not in ALLOWED_TRANSITIONS.get(current, set()):
        raise HTTPException(400, f"Cannot move an order from {current} to {body.status}")

    order.status = body.status
    audit(db, staff, "status_change", "order", order.id, f"{current} -> {body.status}" + (f": {body.note}" if body.note else ""))
    db.commit()
    db.refresh(order)
    return _order_detail(db, order)


@router.post("/orders/{order_id}/notes", response_model=s.AdminOrderDetailOut, status_code=201)
def add_order_note(
    order_id: int,
    body: s.OrderNoteIn,
    db: Session = Depends(get_db),
    staff: models.StaffUser = Depends(require_staff),
):
    """Append a staff note to the order's history without changing its status."""
    order = db.query(models.Order).filter_by(id=order_id).first()
    if not order:
        raise HTTPException(404, "Order not found")
    audit(db, staff, "note", "order", order.id, body.note.strip())
    db.commit()
    db.refresh(order)
    return _order_detail(db, order)


# ---------- review moderation ----------


@router.get("/reviews", response_model=s.AdminReviewListOut)
def list_reviews(
    approved: bool | None = None,
    page: int = 1,
    page_size: int = Query(default=25, le=100),
    db: Session = Depends(get_db),
    _: models.StaffUser = Depends(require_staff),
):
    page = max(page, 1)
    q = db.query(models.Review)
    if approved is not None:
        q = q.filter(models.Review.approved.is_(approved))
    q = q.order_by(models.Review.created_at.desc())
    rows, total, pages = paginate(q, page, page_size)

    titles = dict(
        db.query(models.Product.id, models.Product.title)
        .filter(models.Product.id.in_([r.product_id for r in rows] or [0]))
        .all()
    )
    items = []
    for r in rows:
        out = s.AdminReviewOut.model_validate(r)
        out.product_title = titles.get(r.product_id)
        items.append(out)
    return s.AdminReviewListOut(items=items, total=total, page=page, pages=pages)


def _recount_product_rating(db: Session, product_id: int):
    """Aggregates must always reflect the approved reviews, so recompute rather
    than incrementally adjust, so moderation can never drift them."""
    product = db.query(models.Product).filter_by(id=product_id).first()
    if not product:
        return
    row = (
        db.query(func.coalesce(func.sum(models.Review.rating), 0), func.count(models.Review.id))
        .filter(models.Review.product_id == product_id, models.Review.approved.is_(True))
        .one()
    )
    product.rating_sum = int(row[0] or 0)
    product.rating_count = int(row[1] or 0)


@router.patch("/reviews/{review_id}", response_model=s.AdminReviewOut)
def moderate_review(
    review_id: int,
    body: s.ReviewModerationIn,
    db: Session = Depends(get_db),
    staff: models.StaffUser = Depends(require_staff),
):
    review = db.query(models.Review).filter_by(id=review_id).first()
    if not review:
        raise HTTPException(404, "Review not found")
    review.approved = body.approved
    # Flush first: the recount queries the reviews table, and without this the
    # pending change is not yet visible to that query.
    db.flush()
    _recount_product_rating(db, review.product_id)
    audit(db, staff, "moderate", "review", review.id, "approved" if body.approved else "hidden")
    db.commit()
    db.refresh(review)
    return s.AdminReviewOut.model_validate(review)


@router.delete("/reviews/{review_id}")
def delete_review(
    review_id: int, db: Session = Depends(get_db), staff: models.StaffUser = Depends(require_staff)
):
    review = db.query(models.Review).filter_by(id=review_id).first()
    if not review:
        raise HTTPException(404, "Review not found")
    product_id = review.product_id
    db.delete(review)
    db.flush()
    _recount_product_rating(db, product_id)
    audit(db, staff, "delete", "review", review_id)
    db.commit()
    return {"ok": True}


# ---------- coupons ----------


@router.get("/coupons", response_model=list[s.AdminCouponOut])
def list_coupons(db: Session = Depends(get_db), _: models.StaffUser = Depends(require_staff)):
    return db.query(models.Coupon).order_by(models.Coupon.id.desc()).all()


@router.post("/coupons", response_model=s.AdminCouponOut, status_code=201)
def create_coupon(
    body: s.CouponIn, db: Session = Depends(get_db), staff: models.StaffUser = Depends(require_staff)
):
    if body.discount_type not in ("percent", "fixed"):
        raise HTTPException(400, "discount_type must be 'percent' or 'fixed'")
    if body.discount_type == "percent" and body.value > 100:
        raise HTTPException(400, "A percentage discount cannot exceed 100")

    code = body.code.strip().upper()
    if db.query(models.Coupon).filter(func.upper(models.Coupon.code) == code).first():
        raise HTTPException(400, "That coupon code already exists")

    coupon = models.Coupon(**{**body.model_dump(), "code": code})
    db.add(coupon)
    db.flush()
    audit(db, staff, "create", "coupon", coupon.id, code)
    db.commit()
    db.refresh(coupon)
    return coupon


@router.patch("/coupons/{coupon_id}", response_model=s.AdminCouponOut)
def update_coupon(
    coupon_id: int,
    body: s.CouponIn,
    db: Session = Depends(get_db),
    staff: models.StaffUser = Depends(require_staff),
):
    coupon = db.query(models.Coupon).filter_by(id=coupon_id).first()
    if not coupon:
        raise HTTPException(404, "Coupon not found")
    if body.discount_type not in ("percent", "fixed"):
        raise HTTPException(400, "discount_type must be 'percent' or 'fixed'")
    if body.discount_type == "percent" and body.value > 100:
        raise HTTPException(400, "A percentage discount cannot exceed 100")

    for field, value in body.model_dump().items():
        setattr(coupon, field, value.strip().upper() if field == "code" else value)
    audit(db, staff, "update", "coupon", coupon.id, coupon.code)
    db.commit()
    db.refresh(coupon)
    return coupon


@router.delete("/coupons/{coupon_id}")
def delete_coupon(
    coupon_id: int, db: Session = Depends(get_db), staff: models.StaffUser = Depends(require_staff)
):
    coupon = db.query(models.Coupon).filter_by(id=coupon_id).first()
    if not coupon:
        raise HTTPException(404, "Coupon not found")
    audit(db, staff, "delete", "coupon", coupon.id, coupon.code)
    db.delete(coupon)
    db.commit()
    return {"ok": True}


# ---------- catalogue ----------


@router.get("/products", response_model=s.AdminProductListOut)
def list_products(
    search: str | None = None,
    stock: str | None = Query(default=None, description="out | low"),
    page: int = 1,
    page_size: int = Query(default=25, le=100),
    db: Session = Depends(get_db),
    _: models.StaffUser = Depends(require_staff),
):
    page = max(page, 1)
    q = db.query(models.Product)

    if search:
        term = search.strip().replace("%", "\\%").replace("_", "\\_")
        like = f"%{term}%"
        q = q.filter(
            or_(
                models.Product.title.like(like, escape="\\"),
                models.Product.isbn.like(like, escape="\\"),
                models.Product.author.like(like, escape="\\"),
            )
        )

    if stock == "out":
        q = q.filter(models.Product.quantity <= 0)
    elif stock == "low":
        q = q.filter(models.Product.quantity > 0, models.Product.quantity <= 5)

    q = q.order_by(models.Product.id.desc())
    items, total, pages = paginate(q, page, page_size)
    return s.AdminProductListOut(items=items, total=total, page=page, pages=pages)


@router.patch("/products/{product_id}", response_model=s.AdminProductOut)
def update_product(
    product_id: int,
    body: s.ProductUpdateIn,
    db: Session = Depends(get_db),
    staff: models.StaffUser = Depends(require_staff),
):
    product = db.query(models.Product).filter_by(id=product_id).first()
    if not product:
        raise HTTPException(404, "Product not found")

    changes = body.model_dump(exclude_unset=True)
    if "special_price" in changes and changes["special_price"] is not None:
        price = changes.get("price", product.price)
        if changes["special_price"] >= price:
            raise HTTPException(400, "The offer price must be below the regular price")

    for field, value in changes.items():
        setattr(product, field, value)

    audit(db, staff, "update", "product", product.id, ", ".join(changes) or "no change")
    db.commit()
    db.refresh(product)
    return product


# ---------- customers, messages, subscribers, alerts, audit ----------


@router.get("/customers", response_model=list[s.AdminCustomerOut])
def list_customers(
    page: int = 1,
    page_size: int = Query(default=50, le=200),
    db: Session = Depends(get_db),
    _: models.StaffUser = Depends(require_staff),
):
    page = max(page, 1)
    users = (
        db.query(models.User)
        .order_by(models.User.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    out = []
    for u in users:
        stats = (
            db.query(func.count(models.Order.id), func.coalesce(func.sum(models.Order.total), 0.0))
            .filter(models.Order.user_id == u.id, models.Order.status != "cancelled")
            .one()
        )
        row = s.AdminCustomerOut.model_validate(u)
        row.order_count = int(stats[0] or 0)
        row.total_spent = round(float(stats[1] or 0), 2)
        out.append(row)
    return out


@router.get("/messages", response_model=list[s.AdminMessageOut])
def list_messages(db: Session = Depends(get_db), _: models.StaffUser = Depends(require_staff)):
    return db.query(models.ContactMessage).order_by(models.ContactMessage.created_at.desc()).limit(200).all()


@router.delete("/messages/{message_id}")
def delete_message(
    message_id: int, db: Session = Depends(get_db), staff: models.StaffUser = Depends(require_staff)
):
    row = db.query(models.ContactMessage).filter_by(id=message_id).first()
    if not row:
        raise HTTPException(404, "Message not found")
    db.delete(row)
    audit(db, staff, "delete", "message", message_id)
    db.commit()
    return {"ok": True}


@router.get("/subscribers", response_model=list[s.AdminSubscriberOut])
def list_subscribers(db: Session = Depends(get_db), _: models.StaffUser = Depends(require_staff)):
    return (
        db.query(models.NewsletterSubscriber)
        .order_by(models.NewsletterSubscriber.created_at.desc())
        .limit(1000)
        .all()
    )


@router.get("/stock-alerts", response_model=list[s.AdminStockAlertOut])
def list_stock_alerts(db: Session = Depends(get_db), _: models.StaffUser = Depends(require_staff)):
    rows = (
        db.query(models.StockNotification)
        .filter_by(notified=False)
        .order_by(models.StockNotification.created_at.desc())
        .limit(500)
        .all()
    )
    titles = dict(
        db.query(models.Product.id, models.Product.title)
        .filter(models.Product.id.in_([r.product_id for r in rows] or [0]))
        .all()
    )
    out = []
    for r in rows:
        row = s.AdminStockAlertOut.model_validate(r)
        row.product_title = titles.get(r.product_id)
        out.append(row)
    return out


@router.get("/audit", response_model=list[s.AuditLogOut])
def list_audit(db: Session = Depends(get_db), _: models.StaffUser = Depends(require_admin)):
    return db.query(models.AuditLog).order_by(models.AuditLog.created_at.desc()).limit(200).all()


# ---------- special orders ----------


@router.get("/special-requests", response_model=s.AdminSpecialRequestListOut)
def list_special_requests(
    status: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    db: Session = Depends(get_db),
    _: models.StaffUser = Depends(require_staff),
):
    q = db.query(models.SpecialRequest)
    if status == "open":
        q = q.filter(models.SpecialRequest.status.in_(OPEN_SPECIAL_REQUEST_STATUSES))
    elif status:
        if status not in SPECIAL_REQUEST_STATUSES:
            raise HTTPException(400, "Unknown status")
        q = q.filter(models.SpecialRequest.status == status)

    q = q.order_by(models.SpecialRequest.created_at.desc())
    items, total, pages = paginate(q, page, page_size)

    return s.AdminSpecialRequestListOut(
        items=[s.AdminSpecialRequestOut.model_validate(r) for r in items],
        total=total,
        page=page,
        pages=pages,
        open_count=db.query(models.SpecialRequest)
        .filter(models.SpecialRequest.status.in_(OPEN_SPECIAL_REQUEST_STATUSES))
        .count(),
    )


@router.patch("/special-requests/{request_id}", response_model=s.AdminSpecialRequestOut)
def update_special_request(
    request_id: int,
    body: s.AdminSpecialRequestIn,
    db: Session = Depends(get_db),
    staff: models.StaffUser = Depends(require_staff),
):
    row = db.query(models.SpecialRequest).filter_by(id=request_id).first()
    if not row:
        raise HTTPException(404, "Request not found")

    changes = []
    if body.status is not None and body.status != row.status:
        changes.append(f"{row.status} -> {body.status}")
        row.status = body.status
    if body.staff_note is not None:
        row.staff_note = body.staff_note
        changes.append("note")

    if changes:
        audit(db, staff, "update", "special_request", request_id, ", ".join(changes))
    db.commit()
    db.refresh(row)
    return row


@router.delete("/special-requests/{request_id}")
def delete_special_request(
    request_id: int, db: Session = Depends(get_db), staff: models.StaffUser = Depends(require_staff)
):
    row = db.query(models.SpecialRequest).filter_by(id=request_id).first()
    if not row:
        raise HTTPException(404, "Request not found")
    db.delete(row)
    audit(db, staff, "delete", "special_request", request_id)
    db.commit()
    return {"ok": True}


# ---------- notification settings ----------
#
# Admin-only rather than staff-wide: these hold live API credentials, and the
# blast radius of a leaked token is the shop's WhatsApp number.


def _settings_payload(db: Session) -> s.NotificationSettingsOut:
    cfg = notifications.get_settings(db)
    payload = notifications.redact(cfg)
    payload["whatsapp_enabled"] = notifications.truthy(cfg["whatsapp_enabled"])
    payload["ntfy_enabled"] = notifications.truthy(cfg["ntfy_enabled"])
    payload["whatsapp_ready"] = notifications.whatsapp_ready(cfg)
    payload["ntfy_ready"] = notifications.ntfy_ready(cfg)
    return s.NotificationSettingsOut(**payload)


@router.get("/settings/notifications", response_model=s.NotificationSettingsOut)
def get_notification_settings(
    db: Session = Depends(get_db), _: models.StaffUser = Depends(require_admin)
):
    return _settings_payload(db)


@router.patch("/settings/notifications", response_model=s.NotificationSettingsOut)
def update_notification_settings(
    body: s.NotificationSettingsIn,
    db: Session = Depends(get_db),
    staff: models.StaffUser = Depends(require_admin),
):
    updates = body.model_dump(exclude_unset=True, exclude_none=True)
    # Booleans go in as the "1"/"0" strings the key/value store speaks.
    for key in ("whatsapp_enabled", "ntfy_enabled"):
        if key in updates:
            updates[key] = "1" if updates[key] else "0"

    notifications.save_settings(db, updates)
    # Log which keys moved, never their values.
    audit(db, staff, "update", "settings", "notifications", ", ".join(sorted(updates)))
    db.commit()
    return _settings_payload(db)


@router.post("/settings/notifications/test", response_model=s.TestNotificationOut)
def test_notification_settings(
    db: Session = Depends(get_db), staff: models.StaffUser = Depends(require_admin)
):
    """Send a real message on every enabled channel and report what happened.

    Runs inline rather than in the background, because the whole point is to hand the
    provider's error text straight back to whoever is filling in the form.
    """
    cfg = notifications.get_settings(db)
    if not notifications.whatsapp_ready(cfg) and not notifications.ntfy_ready(cfg):
        raise HTTPException(400, "No notification channel is enabled and fully configured")

    body = (
        f"Test alert from Readers Bookshop admin.\n"
        f"Sent by {staff.name}.\n\n"
        f"If you can read this, new orders will reach you here."
    )
    return {"results": notifications.dispatch(cfg, body, "Readers test alert")}
