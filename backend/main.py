import os
import secrets
from datetime import datetime, timedelta

import bcrypt
from fastapi import BackgroundTasks, Cookie, Depends, FastAPI, HTTPException, Response
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from database import Base, engine, get_db
import migrate
import models
import notifications
import schemas

Base.metadata.create_all(bind=engine)
migrate.migrate()

app = FastAPI(title="Readers Bookshop API")

import admin  # noqa: E402  (imported after models/migrate have run)

app.include_router(admin.router)

CART_COOKIE = "cart_session"
AUTH_COOKIE = "auth_session"
# Secure cookies are required in production (the site is HTTPS-only) but block
# cookie persistence for the http:// test client, so allow opting out.
COOKIE_SECURE = os.environ.get("COOKIE_SECURE", "1") != "0"

SHIPPING_METHODS = {
    "amman": {
        "code": "amman",
        "name": "Delivery within Amman",
        "description": "1–2 business days. Free on orders over 50 JOD.",
        "cost": 2.0,
        "free_over": 50.0,
    },
    "outside": {
        "code": "outside",
        "name": "Delivery outside Amman",
        "description": "2–4 business days across Jordan.",
        "cost": 4.0,
        "free_over": 75.0,
    },
    "pickup": {
        "code": "pickup",
        "name": "Collect in store",
        "description": "Ready within 24h at 7th Circle, Amman.",
        "cost": 0.0,
        "free_over": None,
    },
}

PAYMENT_METHODS = {
    "cod": {
        "code": "cod",
        "name": "Cash on Delivery",
        "description": "Pay the courier in cash when your order arrives.",
    },
    "card_on_delivery": {
        "code": "card_on_delivery",
        "name": "Card on Delivery",
        "description": "Pay by card on the courier's terminal at your door.",
    },
    "pay_in_store": {
        "code": "pay_in_store",
        "name": "Pay in store",
        "description": "Settle at the register when you collect your order.",
    },
}

# Lifecycle of an order as staff actually work it: it arrives as a request, gets
# picked and invoiced at the register, then goes out with the courier who collects.
ORDER_STATUSES = ["placed", "confirmed", "ready", "out_for_delivery", "completed", "cancelled"]

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode()[:72], bcrypt.gensalt()).decode()


def verify_password(password: str, password_hash: str) -> bool:
    return bcrypt.checkpw(password.encode()[:72], password_hash.encode())


_descendants_cache: dict[int, set[int]] | None = None


def get_descendants(db: Session) -> dict[int, set[int]]:
    global _descendants_cache
    if _descendants_cache is not None:
        return _descendants_cache
    cats = db.query(models.Category).all()
    children: dict[int, list[int]] = {}
    for c in cats:
        children.setdefault(c.parent_id, []).append(c.id)

    result: dict[int, set[int]] = {}

    def collect(cid: int) -> set[int]:
        if cid in result:
            return result[cid]
        acc = {cid}
        for child in children.get(cid, []):
            acc |= collect(child)
        result[cid] = acc
        return acc

    for c in cats:
        collect(c.id)
    _descendants_cache = result
    return result


def get_cart_session(response: Response, cart_session: str | None = Cookie(default=None)) -> str:
    if cart_session:
        return cart_session
    token = secrets.token_hex(16)
    response.set_cookie(
        CART_COOKIE,
        token,
        max_age=60 * 60 * 24 * 60,
        httponly=True,
        samesite="lax",
        secure=COOKIE_SECURE,
    )
    return token


SESSION_TTL = timedelta(days=30)


def get_current_user(
    db: Session = Depends(get_db), auth_session: str | None = Cookie(default=None)
) -> models.User | None:
    if not auth_session:
        return None
    session = db.query(models.UserSession).filter_by(token=auth_session).first()
    if not session:
        return None
    # Expire server-side too, since a stolen token must not outlive the cookie's max-age.
    if session.created_at and datetime.utcnow() - session.created_at > SESSION_TTL:
        db.delete(session)
        db.commit()
        return None
    return db.query(models.User).filter_by(id=session.user_id).first()


def require_user(user: models.User | None = Depends(get_current_user)) -> models.User:
    if not user:
        raise HTTPException(401, "Not logged in")
    return user


# ---------- categories ----------


@app.get("/api/categories", response_model=list[schemas.CategoryOut])
def list_categories(db: Session = Depends(get_db)):
    return db.query(models.Category).all()


# ---------- products ----------


def _product_query(
    db: Session,
    category_id: int | None,
    search: str | None,
    in_stock: bool,
    on_sale: bool,
    min_price: float | None,
    max_price: float | None,
    search_description: bool,
    sub_category: bool,
):
    q = db.query(models.Product).filter(models.Product.status.is_(True))

    if on_sale:
        q = q.filter(models.Product.special_price.isnot(None))

    if category_id is not None:
        if sub_category:
            ids = get_descendants(db).get(category_id, {category_id})
        else:
            ids = {category_id}
        q = q.join(models.Product.categories).filter(models.Category.id.in_(ids))

    if search:
        # Escape LIKE metacharacters so a query of "%" doesn't match the whole catalogue.
        escaped = search.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        like = f"%{escaped}%"
        clauses = [
            models.Product.title.like(like, escape="\\"),
            models.Product.isbn.like(like, escape="\\"),
            models.Product.author.like(like, escape="\\"),
        ]
        if search_description:
            clauses.append(models.Product.description.like(like, escape="\\"))
        q = q.filter(or_(*clauses))

    if in_stock:
        q = q.filter(models.Product.quantity > 0)

    # Compare against the price the customer actually pays.
    effective_price = func.coalesce(models.Product.special_price, models.Product.price)
    if min_price is not None:
        q = q.filter(effective_price >= min_price)
    if max_price is not None:
        q = q.filter(effective_price <= max_price)

    return q


@app.get("/api/products", response_model=schemas.ProductListOut)
def list_products(
    category_id: int | None = None,
    search: str | None = None,
    sort: str = "relevance",
    in_stock: bool = False,
    on_sale: bool = False,
    min_price: float | None = None,
    max_price: float | None = None,
    search_description: bool = False,
    sub_category: bool = True,
    page: int = 1,
    page_size: int = 24,
    db: Session = Depends(get_db),
):
    page = max(page, 1)
    page_size = min(max(page_size, 1), 100)

    q = _product_query(
        db, category_id, search, in_stock, on_sale, min_price, max_price, search_description, sub_category
    )

    if category_id is not None:
        # A product filed under both a parent and its child matches the descendant
        # join twice. Plain DISTINCT (not DISTINCT ON, which SQLite ignores) collapses
        # those duplicate rows.
        q = q.distinct()
    total = q.count()

    if sort == "price_asc":
        q = q.order_by(func.coalesce(models.Product.special_price, models.Product.price).asc())
    elif sort == "price_desc":
        q = q.order_by(func.coalesce(models.Product.special_price, models.Product.price).desc())
    elif sort == "newest":
        q = q.order_by(models.Product.date_added.desc().nullslast())
    elif sort == "title":
        q = q.order_by(models.Product.title.asc())
    elif sort == "title_desc":
        q = q.order_by(models.Product.title.desc())
    elif sort == "rating":
        # Products with no reviews sort last rather than tying at zero.
        q = q.order_by(
            (models.Product.rating_sum / func.nullif(models.Product.rating_count, 0)).desc().nullslast(),
            models.Product.rating_count.desc(),
        )
    else:
        q = q.order_by(models.Product.quantity.desc(), models.Product.id.asc())

    items = q.offset((page - 1) * page_size).limit(page_size).all()
    pages = max((total + page_size - 1) // page_size, 1)
    return schemas.ProductListOut(items=items, total=total, page=page, pages=pages, page_size=page_size)


@app.get("/api/products/facets", response_model=schemas.FacetsOut)
def product_facets(
    category_id: int | None = None,
    search: str | None = None,
    in_stock: bool = False,
    on_sale: bool = False,
    search_description: bool = False,
    sub_category: bool = True,
    db: Session = Depends(get_db),
):
    """Price bounds for the current filter set, so the range slider can scale itself."""
    q = _product_query(db, category_id, search, in_stock, on_sale, None, None, search_description, sub_category)
    effective_price = func.coalesce(models.Product.special_price, models.Product.price)
    row = q.with_entities(
        func.min(effective_price), func.max(effective_price), func.count(func.distinct(models.Product.id))
    ).one()
    min_price, max_price, total = float(row[0] or 0), float(row[1] or 0), int(row[2] or 0)

    # 95th percentile, so the slider covers the great majority of the range while
    # the handful of very expensive titles stay reachable by typing a bound.
    slider_max = max_price
    if total > 20:
        offset = int(total * 0.95)
        percentile = (
            q.with_entities(effective_price)
            .filter(effective_price > 0)
            .order_by(effective_price.asc())
            .offset(offset)
            .limit(1)
            .scalar()
        )
        if percentile:
            slider_max = float(percentile)

    return schemas.FacetsOut(
        min_price=min_price,
        max_price=max_price,
        slider_max=max(slider_max, min_price + 1),
        total=total,
    )


@app.get("/api/products/compare", response_model=list[schemas.ProductDetailOut])
def compare_products(ids: str = "", db: Session = Depends(get_db)):
    """Resolve a comma-separated id list into full product records for the compare table."""
    try:
        wanted = [int(part) for part in ids.split(",") if part.strip()][:4]
    except ValueError:
        raise HTTPException(400, "ids must be a comma-separated list of integers")
    if not wanted:
        return []
    rows = db.query(models.Product).filter(models.Product.id.in_(wanted), models.Product.status.is_(True)).all()
    by_id = {p.id: p for p in rows}
    out = []
    for pid in wanted:
        product = by_id.get(pid)
        if not product:
            continue
        detail = schemas.ProductDetailOut.model_validate(product)
        detail.category_ids = [c.id for c in product.categories]
        out.append(detail)
    return out


@app.get("/api/products/{product_id}", response_model=schemas.ProductDetailOut)
def get_product(product_id: int, db: Session = Depends(get_db)):
    product = db.query(models.Product).filter_by(id=product_id, status=True).first()
    if not product:
        raise HTTPException(404, "Product not found")
    out = schemas.ProductDetailOut.model_validate(product)
    out.category_ids = [c.id for c in product.categories]
    return out


@app.get("/api/products/{product_id}/related", response_model=list[schemas.ProductOut])
def related_products(product_id: int, db: Session = Depends(get_db)):
    product = db.query(models.Product).filter_by(id=product_id).first()
    if not product or not product.primary_category_id:
        return []
    return (
        db.query(models.Product)
        .filter(
            models.Product.primary_category_id == product.primary_category_id,
            models.Product.id != product_id,
            models.Product.status.is_(True),
        )
        .order_by(models.Product.quantity.desc())
        .limit(8)
        .all()
    )


# ---------- reviews ----------


@app.get("/api/products/{product_id}/reviews", response_model=schemas.ReviewListOut)
def list_reviews(product_id: int, db: Session = Depends(get_db)):
    product = db.query(models.Product).filter_by(id=product_id).first()
    if not product:
        raise HTTPException(404, "Product not found")
    rows = (
        db.query(models.Review)
        .filter_by(product_id=product_id, approved=True)
        .order_by(models.Review.created_at.desc())
        .all()
    )
    breakdown = {star: 0 for star in range(1, 6)}
    for r in rows:
        breakdown[r.rating] = breakdown.get(r.rating, 0) + 1
    return schemas.ReviewListOut(
        items=rows, total=len(rows), average=product.rating_avg, breakdown=breakdown
    )


@app.post("/api/products/{product_id}/reviews", response_model=schemas.ReviewOut, status_code=201)
def create_review(
    product_id: int,
    body: schemas.ReviewIn,
    db: Session = Depends(get_db),
    session_token: str = Depends(get_cart_session),
    user: models.User | None = Depends(get_current_user),
):
    product = db.query(models.Product).filter_by(id=product_id, status=True).first()
    if not product:
        raise HTTPException(404, "Product not found")

    # One review per product per browser session: without this, the rating average
    # is trivially manipulated by replaying the same unauthenticated POST.
    already = (
        db.query(models.Review)
        .filter_by(product_id=product_id, session_token=session_token)
        .first()
    )
    if already:
        raise HTTPException(409, "You have already reviewed this product")

    review = models.Review(
        product_id=product_id,
        session_token=session_token,
        user_id=user.id if user else None,
        author=body.author.strip(),
        rating=body.rating,
        text=body.text.strip(),
        approved=True,
    )
    db.add(review)
    product.rating_sum = (product.rating_sum or 0) + body.rating
    product.rating_count = (product.rating_count or 0) + 1
    db.commit()
    db.refresh(review)
    return review


# ---------- cart ----------


def _cart_out(db: Session, session_token: str) -> schemas.CartOut:
    rows = db.query(models.CartItem).filter_by(session_token=session_token).all()
    items = []
    subtotal = 0.0
    for row in rows:
        if not row.product:
            continue
        price = row.product.special_price or row.product.price
        line_total = price * row.qty
        subtotal += line_total
        items.append(
            schemas.CartItemOut(
                product_id=row.product_id,
                title=row.product.title,
                price=price,
                image_url=row.product.image_url,
                qty=row.qty,
                line_total=round(line_total, 2),
                quantity_available=row.product.quantity or 0,
            )
        )
    return schemas.CartOut(items=items, subtotal=round(subtotal, 2))


@app.get("/api/cart", response_model=schemas.CartOut)
def get_cart(db: Session = Depends(get_db), session_token: str = Depends(get_cart_session)):
    return _cart_out(db, session_token)


@app.post("/api/cart/items", response_model=schemas.CartOut)
def add_to_cart(
    body: schemas.CartItemIn, db: Session = Depends(get_db), session_token: str = Depends(get_cart_session)
):
    product = db.query(models.Product).filter_by(id=body.product_id, status=True).first()
    if not product:
        raise HTTPException(404, "Product not found")

    available = product.quantity or 0
    if available <= 0:
        raise HTTPException(400, "This item is out of stock")

    row = db.query(models.CartItem).filter_by(session_token=session_token, product_id=body.product_id).first()
    if row:
        # Never let the basket exceed what is actually on the shelf.
        row.qty = min(row.qty + body.qty, available, 99)
    else:
        db.add(
            models.CartItem(
                session_token=session_token,
                product_id=body.product_id,
                qty=min(body.qty, available, 99),
            )
        )
    db.commit()
    return _cart_out(db, session_token)


@app.patch("/api/cart/items/{product_id}", response_model=schemas.CartOut)
def update_cart_item(
    product_id: int,
    body: schemas.CartItemQtyIn,
    db: Session = Depends(get_db),
    session_token: str = Depends(get_cart_session),
):
    row = db.query(models.CartItem).filter_by(session_token=session_token, product_id=product_id).first()
    if not row:
        raise HTTPException(404, "Item not in cart")
    available = (row.product.quantity or 0) if row.product else 0
    if available <= 0:
        raise HTTPException(400, "This item is out of stock")
    row.qty = min(body.qty, available)
    db.commit()
    return _cart_out(db, session_token)


@app.delete("/api/cart/items/{product_id}", response_model=schemas.CartOut)
def remove_cart_item(
    product_id: int, db: Session = Depends(get_db), session_token: str = Depends(get_cart_session)
):
    db.query(models.CartItem).filter_by(session_token=session_token, product_id=product_id).delete()
    db.commit()
    return _cart_out(db, session_token)


# ---------- wishlist ----------


@app.get("/api/wishlist", response_model=schemas.WishlistOut)
def get_wishlist(db: Session = Depends(get_db), session_token: str = Depends(get_cart_session)):
    rows = db.query(models.WishlistItem).filter_by(session_token=session_token).all()
    return schemas.WishlistOut(items=[r.product for r in rows if r.product])


@app.post("/api/wishlist/{product_id}", response_model=schemas.WishlistOut)
def add_wishlist(product_id: int, db: Session = Depends(get_db), session_token: str = Depends(get_cart_session)):
    product = db.query(models.Product).filter_by(id=product_id, status=True).first()
    if not product:
        raise HTTPException(404, "Product not found")
    exists = db.query(models.WishlistItem).filter_by(session_token=session_token, product_id=product_id).first()
    if not exists:
        db.add(models.WishlistItem(session_token=session_token, product_id=product_id))
        db.commit()
    return get_wishlist(db, session_token)


@app.delete("/api/wishlist/{product_id}", response_model=schemas.WishlistOut)
def remove_wishlist(product_id: int, db: Session = Depends(get_db), session_token: str = Depends(get_cart_session)):
    db.query(models.WishlistItem).filter_by(session_token=session_token, product_id=product_id).delete()
    db.commit()
    return get_wishlist(db, session_token)


# ---------- auth ----------


def _create_session(db: Session, response: Response, user: models.User):
    token = secrets.token_hex(24)
    db.add(models.UserSession(token=token, user_id=user.id))
    db.commit()
    response.set_cookie(
        AUTH_COOKIE,
        token,
        max_age=60 * 60 * 24 * 30,
        httponly=True,
        samesite="lax",
        secure=COOKIE_SECURE,
    )


@app.post("/api/auth/register", response_model=schemas.UserOut)
def register(body: schemas.UserCreate, response: Response, db: Session = Depends(get_db)):
    if db.query(models.User).filter_by(email=body.email).first():
        raise HTTPException(400, "Email already registered")
    user = models.User(
        name=body.name,
        email=body.email,
        password_hash=hash_password(body.password),
        telephone=body.telephone,
        newsletter=body.newsletter,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    if body.newsletter:
        _subscribe_newsletter(db, body.email)
    _create_session(db, response, user)
    return user


@app.post("/api/auth/login", response_model=schemas.UserOut)
def login(body: schemas.UserLogin, response: Response, db: Session = Depends(get_db)):
    user = db.query(models.User).filter_by(email=body.email).first()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(401, "Invalid email or password")
    _create_session(db, response, user)
    return user


@app.post("/api/auth/logout")
def logout(response: Response, db: Session = Depends(get_db), auth_session: str | None = Cookie(default=None)):
    if auth_session:
        db.query(models.UserSession).filter_by(token=auth_session).delete()
        db.commit()
    response.delete_cookie(AUTH_COOKIE)
    return {"ok": True}


@app.get("/api/auth/me", response_model=schemas.UserOut)
def me(user: models.User = Depends(require_user)):
    return user


@app.patch("/api/account/profile", response_model=schemas.UserOut)
def update_profile(
    body: schemas.UserUpdate, db: Session = Depends(get_db), user: models.User = Depends(require_user)
):
    user.name = body.name
    user.telephone = body.telephone
    user.newsletter = body.newsletter
    if body.newsletter:
        _subscribe_newsletter(db, user.email)
    db.commit()
    db.refresh(user)
    return user


@app.post("/api/account/password", response_model=schemas.OkOut)
def change_password(
    body: schemas.PasswordChange, db: Session = Depends(get_db), user: models.User = Depends(require_user)
):
    if not verify_password(body.current_password, user.password_hash):
        raise HTTPException(400, "Current password is incorrect")
    user.password_hash = hash_password(body.new_password)
    db.commit()
    return schemas.OkOut(message="Password updated")


# ---------- address book ----------


@app.get("/api/account/addresses", response_model=list[schemas.AddressOut])
def list_addresses(db: Session = Depends(get_db), user: models.User = Depends(require_user)):
    return db.query(models.Address).filter_by(user_id=user.id).order_by(models.Address.id.desc()).all()


@app.post("/api/account/addresses", response_model=schemas.AddressOut, status_code=201)
def create_address(
    body: schemas.AddressIn, db: Session = Depends(get_db), user: models.User = Depends(require_user)
):
    address = models.Address(user_id=user.id, **body.model_dump())
    if body.is_default:
        db.query(models.Address).filter_by(user_id=user.id).update({"is_default": False})
    db.add(address)
    db.commit()
    db.refresh(address)
    return address


@app.put("/api/account/addresses/{address_id}", response_model=schemas.AddressOut)
def update_address(
    address_id: int,
    body: schemas.AddressIn,
    db: Session = Depends(get_db),
    user: models.User = Depends(require_user),
):
    address = db.query(models.Address).filter_by(id=address_id, user_id=user.id).first()
    if not address:
        raise HTTPException(404, "Address not found")
    if body.is_default:
        db.query(models.Address).filter_by(user_id=user.id).update({"is_default": False})
    for field, value in body.model_dump().items():
        setattr(address, field, value)
    db.commit()
    db.refresh(address)
    return address


@app.delete("/api/account/addresses/{address_id}", response_model=schemas.OkOut)
def delete_address(
    address_id: int, db: Session = Depends(get_db), user: models.User = Depends(require_user)
):
    deleted = db.query(models.Address).filter_by(id=address_id, user_id=user.id).delete()
    if not deleted:
        raise HTTPException(404, "Address not found")
    db.commit()
    return schemas.OkOut(message="Address removed")


# ---------- shipping / payment / totals ----------


@app.get("/api/shipping-methods", response_model=list[schemas.ShippingMethodOut])
def shipping_methods():
    return [schemas.ShippingMethodOut(**{k: v for k, v in m.items() if k != "free_over"}) for m in SHIPPING_METHODS.values()]


@app.get("/api/payment-methods", response_model=list[schemas.PaymentMethodOut])
def payment_methods():
    return [schemas.PaymentMethodOut(**m) for m in PAYMENT_METHODS.values()]


def _shipping_cost(method_code: str, subtotal: float) -> float:
    method = SHIPPING_METHODS.get(method_code)
    if not method:
        raise HTTPException(400, "Unknown shipping method")
    free_over = method.get("free_over")
    if free_over is not None and subtotal >= free_over:
        return 0.0
    return float(method["cost"])


def _resolve_coupon(db: Session, code: str | None, subtotal: float) -> tuple[models.Coupon | None, float]:
    if not code:
        return None, 0.0
    coupon = db.query(models.Coupon).filter(func.lower(models.Coupon.code) == code.strip().lower()).first()
    if not coupon or not coupon.active:
        raise HTTPException(400, "Coupon code is not valid")
    if coupon.expires_at and coupon.expires_at < datetime.utcnow():
        raise HTTPException(400, "Coupon has expired")
    if coupon.uses_remaining is not None and coupon.uses_remaining <= 0:
        raise HTTPException(400, "Coupon is no longer available")
    if subtotal < (coupon.min_subtotal or 0):
        raise HTTPException(400, f"Coupon requires a minimum subtotal of {coupon.min_subtotal:.2f} JOD")

    if coupon.discount_type == "percent":
        discount = subtotal * (coupon.value / 100.0)
    else:
        discount = coupon.value
    return coupon, round(min(discount, subtotal), 2)


def _compute_totals(
    db: Session, subtotal: float, shipping_method: str, coupon_code: str | None
) -> tuple[schemas.TotalsOut, models.Coupon | None]:
    coupon, discount = _resolve_coupon(db, coupon_code, subtotal)
    shipping_cost = _shipping_cost(shipping_method, subtotal - discount)

    totals = schemas.TotalsOut(
        subtotal=round(subtotal, 2),
        shipping_cost=round(shipping_cost, 2),
        discount=discount,
        total=max(round(subtotal - discount + shipping_cost, 2), 0.0),
        coupon_code=coupon.code if coupon else None,
    )
    return totals, coupon


@app.post("/api/checkout/totals", response_model=schemas.TotalsOut)
def checkout_totals(
    body: schemas.CheckoutTotalsIn,
    db: Session = Depends(get_db),
    session_token: str = Depends(get_cart_session),
):
    cart = _cart_out(db, session_token)
    if not cart.items:
        raise HTTPException(400, "Cart is empty")
    totals, _ = _compute_totals(db, cart.subtotal, body.shipping_method, body.coupon_code)
    return totals


@app.get("/api/coupons/{code}", response_model=schemas.CouponOut)
def validate_coupon(code: str, db: Session = Depends(get_db), session_token: str = Depends(get_cart_session)):
    cart = _cart_out(db, session_token)
    coupon, discount = _resolve_coupon(db, code, cart.subtotal)
    return schemas.CouponOut(
        code=coupon.code,
        description=coupon.description,
        discount_type=coupon.discount_type,
        value=coupon.value,
        discount=discount,
    )


# ---------- checkout ----------


@app.post("/api/checkout", response_model=schemas.OrderOut)
def checkout(
    body: schemas.CheckoutIn,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    session_token: str = Depends(get_cart_session),
    user: models.User | None = Depends(get_current_user),
):
    cart_rows = db.query(models.CartItem).filter_by(session_token=session_token).all()
    if not cart_rows:
        raise HTTPException(400, "Cart is empty")
    if body.payment_method not in PAYMENT_METHODS:
        raise HTTPException(400, "Unknown payment method")

    subtotal = 0.0
    line_items: list[tuple[models.Product, float, int]] = []
    for row in cart_rows:
        if not row.product:
            continue
        price = row.product.special_price or row.product.price
        subtotal += price * row.qty
        line_items.append((row.product, price, row.qty))

    if not line_items:
        raise HTTPException(400, "Cart is empty")

    totals, coupon = _compute_totals(db, subtotal, body.shipping_method, body.coupon_code)

    order = models.Order(
        session_token=session_token,
        user_id=user.id if user else None,
        email=body.email,
        telephone=body.telephone,
        first_name=body.first_name,
        last_name=body.last_name,
        address_1=body.address_1,
        address_2=body.address_2,
        city=body.city,
        area=body.area,
        postcode=body.postcode,
        country=body.country,
        shipping_method=SHIPPING_METHODS[body.shipping_method]["name"],
        payment_method=PAYMENT_METHODS[body.payment_method]["name"],
        comment=body.comment,
        special_requests=body.special_requests,
        subtotal=totals.subtotal,
        shipping_cost=totals.shipping_cost,
        discount=totals.discount,
        coupon_code=totals.coupon_code,
        total=totals.total,
        status="placed",
    )
    db.add(order)
    db.flush()

    for product, price, qty in line_items:
        db.add(
            models.OrderItem(
                order_id=order.id, product_id=product.id, title=product.title, price=price, qty=qty
            )
        )
        # Stock is deliberately NOT decremented here. An online order is a request:
        # staff pick it, close the invoice at the register, and hand it to the courier,
        # so the POS remains the single source of truth for inventory.

    if coupon is not None and coupon.uses_remaining is not None:
        coupon.uses_remaining -= 1

    if body.newsletter:
        _subscribe_newsletter(db, body.email)

    db.query(models.CartItem).filter_by(session_token=session_token).delete()
    db.commit()
    db.refresh(order)

    # Staff alert goes out after the response, so a slow provider never keeps a
    # customer waiting on their confirmation.
    notifications.notify_new_order(db, background_tasks, order)
    return order


def _orders_query(db: Session, session_token: str, user: models.User | None):
    """A customer's orders: everything from this browser, plus anything tied to their account."""
    if user:
        return db.query(models.Order).filter(
            or_(models.Order.user_id == user.id, models.Order.session_token == session_token)
        )
    return db.query(models.Order).filter(models.Order.session_token == session_token)


@app.get("/api/orders", response_model=list[schemas.OrderOut])
def list_orders(
    db: Session = Depends(get_db),
    session_token: str = Depends(get_cart_session),
    user: models.User | None = Depends(get_current_user),
):
    return _orders_query(db, session_token, user).order_by(models.Order.created_at.desc()).all()


@app.get("/api/orders/{order_id}", response_model=schemas.OrderOut)
def get_order(
    order_id: int,
    db: Session = Depends(get_db),
    session_token: str = Depends(get_cart_session),
    user: models.User | None = Depends(get_current_user),
):
    order = _orders_query(db, session_token, user).filter(models.Order.id == order_id).first()
    if not order:
        raise HTTPException(404, "Order not found")
    return order


# ---------- stock notifications / newsletter / contact ----------


@app.post("/api/products/{product_id}/notify", response_model=schemas.OkOut, status_code=201)
def notify_when_in_stock(product_id: int, body: schemas.StockNotifyIn, db: Session = Depends(get_db)):
    product = db.query(models.Product).filter_by(id=product_id, status=True).first()
    if not product:
        raise HTTPException(404, "Product not found")
    if product.quantity and product.quantity > 0:
        raise HTTPException(400, "This item is already in stock")
    exists = (
        db.query(models.StockNotification)
        .filter_by(product_id=product_id, email=body.email, notified=False)
        .first()
    )
    if not exists:
        db.add(models.StockNotification(product_id=product_id, email=body.email))
        db.commit()
    return schemas.OkOut(message="We'll email you when this title is back in stock.")


def _subscribe_newsletter(db: Session, email: str) -> None:
    exists = db.query(models.NewsletterSubscriber).filter_by(email=email).first()
    if not exists:
        db.add(models.NewsletterSubscriber(email=email))
        db.commit()


@app.post("/api/newsletter", response_model=schemas.OkOut, status_code=201)
def subscribe_newsletter(body: schemas.NewsletterIn, db: Session = Depends(get_db)):
    _subscribe_newsletter(db, body.email)
    return schemas.OkOut(message="You're subscribed. Watch your inbox for new titles.")


@app.post("/api/contact", response_model=schemas.OkOut, status_code=201)
def contact(body: schemas.ContactIn, db: Session = Depends(get_db)):
    db.add(models.ContactMessage(name=body.name, email=body.email, enquiry=body.enquiry))
    db.commit()
    return schemas.OkOut(message="Thanks, we'll get back to you shortly.")


# ---------- special orders ----------


@app.post("/api/special-requests", response_model=schemas.SpecialRequestOut, status_code=201)
def create_special_request(
    body: schemas.SpecialRequestIn,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    session_token: str = Depends(get_cart_session),
    user: models.User | None = Depends(get_current_user),
):
    request = models.SpecialRequest(
        user_id=user.id if user else None,
        session_token=session_token,
        name=body.name,
        email=body.email,
        telephone=body.telephone,
        title=body.title,
        author=body.author,
        isbn=body.isbn,
        quantity=body.quantity,
        notes=body.notes,
        status="new",
    )
    db.add(request)
    db.commit()
    db.refresh(request)

    notifications.notify_special_request(db, background_tasks, request)
    return request


@app.get("/api/special-requests", response_model=list[schemas.SpecialRequestOut])
def list_special_requests(
    db: Session = Depends(get_db),
    session_token: str = Depends(get_cart_session),
    user: models.User | None = Depends(get_current_user),
):
    """The requests this visitor can see: theirs by browser, plus their account's."""
    q = db.query(models.SpecialRequest)
    if user:
        q = q.filter(
            or_(
                models.SpecialRequest.user_id == user.id,
                models.SpecialRequest.session_token == session_token,
            )
        )
    else:
        q = q.filter(models.SpecialRequest.session_token == session_token)
    return q.order_by(models.SpecialRequest.created_at.desc()).limit(50).all()


@app.get("/api/health")
def health():
    return {"ok": True}
