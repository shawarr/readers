from datetime import datetime

from pydantic import BaseModel, EmailStr, Field


class StaffLogin(BaseModel):
    # A plain identifier, not an email: staff sign in with a short username.
    username: str = Field(min_length=2, max_length=128)
    password: str


class StaffOut(BaseModel):
    id: int
    name: str
    email: str  # the login identifier; may be a username rather than an address
    role: str

    class Config:
        from_attributes = True


class StaffCreate(BaseModel):
    name: str = Field(min_length=2, max_length=64)
    username: str = Field(min_length=2, max_length=128)
    password: str = Field(min_length=5, max_length=128)
    role: str = "staff"


# ---------- dashboard ----------


class DashboardOut(BaseModel):
    orders_today: int
    orders_week: int
    revenue_week: float
    pending_orders: int
    pending_reviews: int
    unread_messages: int
    out_of_stock: int
    low_stock: int
    newsletter_subscribers: int
    status_breakdown: dict[str, int]


# ---------- orders ----------


class AdminOrderItemOut(BaseModel):
    product_id: int | None
    title: str
    price: float
    qty: int
    # Resolved from the catalogue so the picker has a cover, shelf location hints
    # and current stock without opening another tab.
    isbn: str | None = None
    author: str | None = None
    image_url: str | None = None
    current_quantity: int | None = None

    class Config:
        from_attributes = True


class OrderHistoryOut(BaseModel):
    action: str
    detail: str | None
    staff_name: str | None
    created_at: datetime

    class Config:
        from_attributes = True


class AdminOrderOut(BaseModel):
    id: int
    status: str
    created_at: datetime
    total: float
    subtotal: float
    shipping_cost: float
    discount: float
    coupon_code: str | None
    first_name: str | None
    last_name: str | None
    email: str | None
    telephone: str | None
    city: str | None
    shipping_method: str | None
    payment_method: str | None
    item_count: int = 0
    # Flagged in the list so staff can spot orders needing attention before
    # opening them.
    has_special_requests: bool = False

    class Config:
        from_attributes = True


class AdminOrderDetailOut(AdminOrderOut):
    address_1: str | None = None
    address_2: str | None = None
    area: str | None = None
    postcode: str | None = None
    country: str | None = None
    comment: str | None = None
    special_requests: str | None = None
    user_id: int | None = None
    items: list[AdminOrderItemOut] = []
    history: list[OrderHistoryOut] = []
    customer_order_count: int = 0
    customer_total_spent: float = 0.0


class AdminOrderListOut(BaseModel):
    items: list[AdminOrderOut]
    total: int
    page: int
    pages: int


class OrderNoteIn(BaseModel):
    note: str = Field(min_length=1, max_length=1000)


class OrderStatusIn(BaseModel):
    status: str
    note: str | None = Field(default=None, max_length=500)


# ---------- reviews ----------


class AdminReviewOut(BaseModel):
    id: int
    product_id: int
    product_title: str | None = None
    author: str
    rating: int
    text: str
    approved: bool
    created_at: datetime

    class Config:
        from_attributes = True


class AdminReviewListOut(BaseModel):
    items: list[AdminReviewOut]
    total: int
    page: int
    pages: int


class ReviewModerationIn(BaseModel):
    approved: bool


# ---------- coupons ----------


class CouponIn(BaseModel):
    code: str = Field(min_length=3, max_length=32)
    description: str | None = Field(default=None, max_length=200)
    discount_type: str = "percent"
    value: float = Field(gt=0)
    min_subtotal: float = Field(default=0.0, ge=0)
    active: bool = True
    uses_remaining: int | None = Field(default=None, ge=0)


class AdminCouponOut(BaseModel):
    id: int
    code: str
    description: str | None
    discount_type: str
    value: float
    min_subtotal: float
    active: bool
    uses_remaining: int | None

    class Config:
        from_attributes = True


# ---------- products ----------


class AdminProductOut(BaseModel):
    id: int
    title: str
    author: str | None
    isbn: str | None
    price: float
    special_price: float | None
    quantity: int
    status: bool
    image_url: str | None
    rating_avg: float = 0.0
    rating_count: int = 0

    class Config:
        from_attributes = True


class AdminProductListOut(BaseModel):
    items: list[AdminProductOut]
    total: int
    page: int
    pages: int


class ProductUpdateIn(BaseModel):
    """Stock is editable here. A scheduled job syncs quantities from the shop's
    POS, so manual edits are a stopgap between runs rather than the primary
    source of truth."""

    quantity: int | None = Field(default=None, ge=0)
    price: float | None = Field(default=None, ge=0)
    special_price: float | None = Field(default=None, ge=0)
    status: bool | None = None
    description: str | None = None
    publisher: str | None = None
    book_format: str | None = None
    pages: int | None = Field(default=None, ge=0)
    publication_year: int | None = None
    language: str | None = None


# ---------- customers / messages ----------


class AdminCustomerOut(BaseModel):
    id: int
    name: str
    email: str
    telephone: str | None
    newsletter: bool
    created_at: datetime
    order_count: int = 0
    total_spent: float = 0.0

    class Config:
        from_attributes = True


class AdminMessageOut(BaseModel):
    id: int
    name: str
    email: str
    enquiry: str
    created_at: datetime

    class Config:
        from_attributes = True


class AdminSubscriberOut(BaseModel):
    id: int
    email: str
    created_at: datetime

    class Config:
        from_attributes = True


class AdminStockAlertOut(BaseModel):
    id: int
    product_id: int
    product_title: str | None = None
    email: str
    notified: bool
    created_at: datetime

    class Config:
        from_attributes = True


class AuditLogOut(BaseModel):
    id: int
    staff_name: str | None
    action: str
    entity_type: str
    entity_id: str | None
    detail: str | None
    created_at: datetime

    class Config:
        from_attributes = True


class PagedOut(BaseModel):
    total: int
    page: int
    pages: int
