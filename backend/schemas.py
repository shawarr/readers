from datetime import datetime

from pydantic import BaseModel, EmailStr, Field


class CategoryOut(BaseModel):
    id: int
    name: str
    parent_id: int | None
    is_collection: bool

    class Config:
        from_attributes = True


class ProductOut(BaseModel):
    id: int
    title: str
    author: str | None
    isbn: str | None
    price: float
    special_price: float | None
    quantity: int
    image_url: str | None
    primary_category_id: int | None
    rating_avg: float = 0.0
    rating_count: int = 0

    class Config:
        from_attributes = True


class ProductDetailOut(ProductOut):
    description: str | None
    publisher: str | None = None
    book_format: str | None = None
    pages: int | None = None
    publication_year: int | None = None
    language: str | None = None
    category_ids: list[int] = []


class ProductListOut(BaseModel):
    items: list[ProductOut]
    total: int
    page: int
    pages: int
    page_size: int


class FacetsOut(BaseModel):
    min_price: float
    max_price: float
    # Where the price slider should top out. The catalogue has a long tail (a few
    # collector's editions in the hundreds), so scaling the control to the true
    # maximum leaves almost all books crammed into the first few pixels.
    slider_max: float
    total: int


# ---------- reviews ----------


class ReviewIn(BaseModel):
    author: str = Field(min_length=2, max_length=64)
    rating: int = Field(ge=1, le=5)
    text: str = Field(min_length=10, max_length=2000)


class ReviewOut(BaseModel):
    id: int
    author: str
    rating: int
    text: str
    created_at: datetime

    class Config:
        from_attributes = True


class ReviewListOut(BaseModel):
    items: list[ReviewOut]
    total: int
    average: float
    breakdown: dict[int, int]


# ---------- cart ----------


class CartItemIn(BaseModel):
    product_id: int
    qty: int = Field(default=1, ge=1, le=99)


class CartItemQtyIn(BaseModel):
    qty: int = Field(ge=1, le=99)


class CartItemOut(BaseModel):
    product_id: int
    title: str
    price: float
    image_url: str | None
    qty: int
    line_total: float
    quantity_available: int = 0


class CartOut(BaseModel):
    items: list[CartItemOut]
    subtotal: float


class WishlistOut(BaseModel):
    items: list[ProductOut]


# ---------- auth / account ----------


class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    telephone: str | None = None
    newsletter: bool = False


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserUpdate(BaseModel):
    name: str = Field(min_length=2, max_length=128)
    telephone: str | None = None
    newsletter: bool = False


class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(min_length=6, max_length=128)


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    telephone: str | None = None
    newsletter: bool = False

    class Config:
        from_attributes = True


class AddressIn(BaseModel):
    first_name: str = Field(min_length=1, max_length=64)
    last_name: str = Field(min_length=1, max_length=64)
    telephone: str | None = None
    address_1: str = Field(min_length=3, max_length=200)
    address_2: str | None = None
    city: str = Field(min_length=2, max_length=64)
    area: str | None = None
    postcode: str | None = None
    country: str = "Jordan"
    is_default: bool = False


class AddressOut(AddressIn):
    id: int

    class Config:
        from_attributes = True


# ---------- coupons / gift certificates ----------


class CouponOut(BaseModel):
    code: str
    description: str | None
    discount_type: str
    value: float
    discount: float


# ---------- checkout ----------


class ShippingMethodOut(BaseModel):
    code: str
    name: str
    description: str
    cost: float


class PaymentMethodOut(BaseModel):
    code: str
    name: str
    description: str


class CheckoutTotalsIn(BaseModel):
    shipping_method: str = "amman"
    coupon_code: str | None = None


class TotalsOut(BaseModel):
    subtotal: float
    shipping_cost: float
    discount: float
    total: float
    coupon_code: str | None = None


class CheckoutIn(BaseModel):
    email: EmailStr
    telephone: str = Field(min_length=6, max_length=32)
    first_name: str = Field(min_length=1, max_length=64)
    last_name: str = Field(min_length=1, max_length=64)
    address_1: str = Field(min_length=3, max_length=200)
    address_2: str | None = None
    city: str = Field(min_length=2, max_length=64)
    area: str | None = None
    postcode: str | None = None
    country: str = "Jordan"
    shipping_method: str = "amman"
    payment_method: str = "cod"
    comment: str | None = Field(default=None, max_length=1000)
    special_requests: str | None = Field(default=None, max_length=2000)
    coupon_code: str | None = None
    newsletter: bool = False


class OrderItemOut(BaseModel):
    title: str
    price: float
    qty: int
    product_id: int | None = None

    class Config:
        from_attributes = True


class OrderOut(BaseModel):
    id: int
    total: float
    status: str
    created_at: datetime
    items: list[OrderItemOut]
    subtotal: float = 0.0
    shipping_cost: float = 0.0
    discount: float = 0.0
    shipping_method: str | None = None
    payment_method: str | None = None
    comment: str | None = None
    special_requests: str | None = None
    first_name: str | None = None
    last_name: str | None = None
    address_1: str | None = None
    city: str | None = None
    country: str | None = None
    email: str | None = None
    telephone: str | None = None

    class Config:
        from_attributes = True


# ---------- notifications / misc ----------


class StockNotifyIn(BaseModel):
    email: EmailStr


class NewsletterIn(BaseModel):
    email: EmailStr


class ContactIn(BaseModel):
    name: str = Field(min_length=2, max_length=64)
    email: EmailStr
    enquiry: str = Field(min_length=10, max_length=2000)


class OkOut(BaseModel):
    ok: bool = True
    message: str | None = None


# ---------- special orders ----------


class SpecialRequestIn(BaseModel):
    name: str = Field(min_length=2, max_length=64)
    email: EmailStr
    telephone: str | None = Field(default=None, max_length=32)
    title: str = Field(min_length=2, max_length=256)
    author: str | None = Field(default=None, max_length=128)
    isbn: str | None = Field(default=None, max_length=32)
    quantity: int = Field(default=1, ge=1, le=99)
    notes: str | None = Field(default=None, max_length=2000)


class SpecialRequestOut(BaseModel):
    id: int
    title: str
    author: str | None
    isbn: str | None
    quantity: int
    notes: str | None
    status: str
    created_at: datetime

    class Config:
        from_attributes = True
