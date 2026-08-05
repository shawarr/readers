from datetime import datetime

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Table,
    Text,
)
from sqlalchemy.orm import relationship

from database import Base

product_categories = Table(
    "product_categories",
    Base.metadata,
    Column("product_id", Integer, ForeignKey("products.id"), primary_key=True),
    Column("category_id", Integer, ForeignKey("categories.id"), primary_key=True),
)


class Category(Base):
    __tablename__ = "categories"
    id = Column(Integer, primary_key=True)
    name = Column(String, nullable=False)
    parent_id = Column(Integer, ForeignKey("categories.id"), nullable=True)
    is_collection = Column(Boolean, default=False)


class Product(Base):
    __tablename__ = "products"
    id = Column(Integer, primary_key=True)
    title = Column(String, nullable=False)
    author = Column(String, nullable=True)
    isbn = Column(String, nullable=True)
    price = Column(Float, nullable=False)
    special_price = Column(Float, nullable=True)
    # Kept in step with the shop's POS by a scheduled sync, and editable by staff
    # in the admin between runs. Checkout still never decrements it: an online
    # order is a request, invoiced at the register.
    quantity = Column(Integer, default=0)
    status = Column(Boolean, default=True)
    image_url = Column(String, nullable=True)
    description = Column(Text, nullable=True)
    primary_category_id = Column(Integer, ForeignKey("categories.id"), nullable=True)
    date_added = Column(DateTime, nullable=True)

    # Book specification fields, mirroring the metadata readers.jo exposes on its
    # product pages (format / pages / publication year).
    publisher = Column(String, nullable=True)
    book_format = Column(String, nullable=True)
    pages = Column(Integer, nullable=True)
    publication_year = Column(Integer, nullable=True)
    language = Column(String, nullable=True)

    # Denormalised review aggregates so listing queries can sort/filter by rating
    # without joining 16k+ products against the reviews table on every request.
    rating_sum = Column(Integer, default=0, nullable=False)
    rating_count = Column(Integer, default=0, nullable=False)

    categories = relationship("Category", secondary=product_categories)
    primary_category = relationship("Category", foreign_keys=[primary_category_id])

    @property
    def rating_avg(self) -> float:
        if not self.rating_count:
            return 0.0
        return round(self.rating_sum / self.rating_count, 2)


class Review(Base):
    __tablename__ = "reviews"
    id = Column(Integer, primary_key=True)
    product_id = Column(Integer, ForeignKey("products.id"), index=True, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    session_token = Column(String, index=True, nullable=True)
    author = Column(String, nullable=False)
    rating = Column(Integer, nullable=False)
    text = Column(Text, nullable=False)
    approved = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, nullable=False)
    password_hash = Column(String, nullable=False)
    telephone = Column(String, nullable=True)
    newsletter = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class Address(Base):
    __tablename__ = "addresses"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), index=True, nullable=False)
    first_name = Column(String, nullable=False)
    last_name = Column(String, nullable=False)
    telephone = Column(String, nullable=True)
    address_1 = Column(String, nullable=False)
    address_2 = Column(String, nullable=True)
    city = Column(String, nullable=False)
    area = Column(String, nullable=True)
    postcode = Column(String, nullable=True)
    country = Column(String, default="Jordan")
    is_default = Column(Boolean, default=False)


class UserSession(Base):
    __tablename__ = "user_sessions"
    token = Column(String, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime, default=datetime.utcnow)


class CartItem(Base):
    __tablename__ = "cart_items"
    id = Column(Integer, primary_key=True)
    session_token = Column(String, index=True, nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"))
    qty = Column(Integer, default=1)
    product = relationship("Product")


class WishlistItem(Base):
    __tablename__ = "wishlist_items"
    id = Column(Integer, primary_key=True)
    session_token = Column(String, index=True, nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"))
    product = relationship("Product")


class Coupon(Base):
    __tablename__ = "coupons"
    id = Column(Integer, primary_key=True)
    code = Column(String, unique=True, index=True, nullable=False)
    description = Column(String, nullable=True)
    discount_type = Column(String, default="percent")  # "percent" | "fixed"
    value = Column(Float, nullable=False)
    min_subtotal = Column(Float, default=0.0)
    active = Column(Boolean, default=True)
    expires_at = Column(DateTime, nullable=True)
    uses_remaining = Column(Integer, nullable=True)  # NULL = unlimited


class Order(Base):
    __tablename__ = "orders"
    id = Column(Integer, primary_key=True)
    session_token = Column(String, index=True, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)

    # Contact + delivery snapshot, captured at checkout time so later edits to the
    # customer's address book never rewrite the history of a placed order.
    email = Column(String, nullable=True)
    telephone = Column(String, nullable=True)
    first_name = Column(String, nullable=True)
    last_name = Column(String, nullable=True)
    address_1 = Column(String, nullable=True)
    address_2 = Column(String, nullable=True)
    city = Column(String, nullable=True)
    area = Column(String, nullable=True)
    postcode = Column(String, nullable=True)
    country = Column(String, nullable=True)

    shipping_method = Column(String, nullable=True)
    payment_method = Column(String, nullable=True)
    # Two distinct free-text fields: `comment` is logistics for the courier,
    # `special_requests` is something staff must action while picking the order
    # (gift wrapping, a specific edition, hold for collection).
    comment = Column(Text, nullable=True)
    special_requests = Column(Text, nullable=True)

    subtotal = Column(Float, default=0.0)
    shipping_cost = Column(Float, default=0.0)
    discount = Column(Float, default=0.0)
    coupon_code = Column(String, nullable=True)
    total = Column(Float, nullable=False)

    status = Column(String, default="placed")
    created_at = Column(DateTime, default=datetime.utcnow)
    items = relationship("OrderItem", backref="order")


class OrderItem(Base):
    __tablename__ = "order_items"
    id = Column(Integer, primary_key=True)
    order_id = Column(Integer, ForeignKey("orders.id"))
    product_id = Column(Integer, ForeignKey("products.id"))
    title = Column(String)
    price = Column(Float)
    qty = Column(Integer)


class StockNotification(Base):
    __tablename__ = "stock_notifications"
    id = Column(Integer, primary_key=True)
    product_id = Column(Integer, ForeignKey("products.id"), index=True, nullable=False)
    email = Column(String, nullable=False)
    notified = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class StaffUser(Base):
    """Shop staff. Deliberately a separate table from customer `User`: different
    trust level, different session cookie, and a customer must never be able to
    escalate into the admin by editing their own record."""

    __tablename__ = "staff_users"
    id = Column(Integer, primary_key=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, nullable=False)
    password_hash = Column(String, nullable=False)
    role = Column(String, default="staff")  # "admin" | "staff"
    active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    last_login_at = Column(DateTime, nullable=True)


class StaffSession(Base):
    __tablename__ = "staff_sessions"
    token = Column(String, primary_key=True)
    staff_id = Column(Integer, ForeignKey("staff_users.id"), index=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class AuditLog(Base):
    """Who changed what. Order status and pricing are money-adjacent, so every
    admin mutation is recorded."""

    __tablename__ = "audit_log"
    id = Column(Integer, primary_key=True)
    staff_id = Column(Integer, ForeignKey("staff_users.id"), index=True, nullable=True)
    staff_name = Column(String, nullable=True)
    action = Column(String, nullable=False)
    entity_type = Column(String, nullable=False)
    entity_id = Column(String, nullable=True)
    detail = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, index=True)


class NewsletterSubscriber(Base):
    __tablename__ = "newsletter_subscribers"
    id = Column(Integer, primary_key=True)
    email = Column(String, unique=True, index=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class ContactMessage(Base):
    __tablename__ = "contact_messages"
    id = Column(Integer, primary_key=True)
    name = Column(String, nullable=False)
    email = Column(String, nullable=False)
    enquiry = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class SpecialRequest(Base):
    """A customer asking for a title the shop doesn't currently stock.

    Deliberately not tied to a Product: the whole point is that the thing being
    asked for isn't in the catalogue yet. Staff work these by hand, so the
    status field tracks the sourcing conversation rather than any stock state.
    """

    __tablename__ = "special_requests"
    id = Column(Integer, primary_key=True)
    # Anonymous requests are allowed, since losing a lead to a signup wall would be
    # worse than an unauthenticated row. Session ties it to the browser so the
    # customer can still see their own requests back.
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    session_token = Column(String, index=True, nullable=True)

    name = Column(String, nullable=False)
    email = Column(String, nullable=False)
    telephone = Column(String, nullable=True)

    title = Column(String, nullable=False)
    author = Column(String, nullable=True)
    isbn = Column(String, nullable=True)
    quantity = Column(Integer, default=1)
    notes = Column(Text, nullable=True)

    status = Column(String, default="new", index=True)
    staff_note = Column(Text, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class Setting(Base):
    """Key/value store for config staff edit from the admin panel.

    Deliberately untyped: these are settings a shop owner changes a handful of
    times ever, and a string column keeps adding one to a form change rather
    than a migration.
    """

    __tablename__ = "settings"
    key = Column(String, primary_key=True)
    value = Column(Text, nullable=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
