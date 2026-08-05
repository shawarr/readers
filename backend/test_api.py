"""End-to-end API tests covering every storefront endpoint."""

from fastapi.testclient import TestClient

import main
import models


# ---------- catalogue ----------


def test_health(client):
    assert client.get("/api/health").json() == {"ok": True}


def test_categories(client):
    names = {c["name"] for c in client.get("/api/categories").json()}
    assert names == {"Books", "Fiction", "Toys"}


def test_list_products_excludes_disabled(client):
    data = client.get("/api/products").json()
    titles = {p["title"] for p in data["items"]}
    assert "Unpublished Draft" not in titles
    assert data["total"] == 4


def test_category_filter_includes_descendants(client):
    """Asking for Books must also return products filed only under its Fiction child."""
    data = client.get("/api/products", params={"category_id": 1}).json()
    assert data["total"] == 3
    assert {p["id"] for p in data["items"]} == {10, 11, 12}


def test_category_filter_deduplicates_multi_filed_products(client):
    """Products 10-12 sit under both Books and its Fiction child; each must appear once."""
    data = client.get("/api/products", params={"category_id": 1, "page_size": 100}).json()
    ids = [p["id"] for p in data["items"]]
    assert sorted(ids) == [10, 11, 12]
    assert len(ids) == len(set(ids))
    assert data["total"] == 3


def test_category_filter_combines_with_every_sort(client):
    """DISTINCT + ORDER BY on a computed expression must not blow up on SQLite."""
    for sort in ("relevance", "price_asc", "price_desc", "newest", "title", "title_desc", "rating"):
        res = client.get("/api/products", params={"category_id": 1, "sort": sort, "page_size": 100})
        assert res.status_code == 200, f"sort={sort} failed: {res.text}"
        ids = [p["id"] for p in res.json()["items"]]
        assert sorted(ids) == [10, 11, 12], f"sort={sort} returned {ids}"


def test_category_filter_without_subcategories(client):
    data = client.get("/api/products", params={"category_id": 1, "sub_category": False}).json()
    assert {p["id"] for p in data["items"]} == {10, 11, 12}
    data = client.get("/api/products", params={"category_id": 3, "sub_category": False}).json()
    assert {p["id"] for p in data["items"]} == {13}


def test_in_stock_and_on_sale_filters(client):
    in_stock = client.get("/api/products", params={"in_stock": True}).json()
    assert 12 not in {p["id"] for p in in_stock["items"]}

    on_sale = client.get("/api/products", params={"on_sale": True}).json()
    assert {p["id"] for p in on_sale["items"]} == {11}


def test_price_filter_uses_special_price(client):
    """The 30 JOD hardback sells for 20, so a max of 25 must still include it."""
    data = client.get("/api/products", params={"max_price": 25}).json()
    ids = {p["id"] for p in data["items"]}
    assert 11 in ids
    assert 12 in ids

    data = client.get("/api/products", params={"min_price": 13}).json()
    assert {p["id"] for p in data["items"]} == {11, 12}


def test_search_matches_title_author_isbn(client):
    assert client.get("/api/products", params={"search": "Puzzle"}).json()["total"] == 1
    assert client.get("/api/products", params={"search": "A. Writer"}).json()["total"] == 1
    assert client.get("/api/products", params={"search": "2222222222"}).json()["total"] == 1


def test_search_in_description_is_opt_in(client, db):
    product = db.query(models.Product).filter_by(id=13).first()
    product.description = "A delightful marquetry set"
    db.commit()

    assert client.get("/api/products", params={"search": "marquetry"}).json()["total"] == 0
    hit = client.get("/api/products", params={"search": "marquetry", "search_description": True}).json()
    assert hit["total"] == 1


def test_search_escapes_like_wildcards(client):
    """A bare % must be a literal, not a wildcard matching the whole catalogue."""
    assert client.get("/api/products", params={"search": "%"}).json()["total"] == 0
    assert client.get("/api/products", params={"search": "_"}).json()["total"] == 0
    # A real substring still matches.
    assert client.get("/api/products", params={"search": "Puzzle"}).json()["total"] == 1


def test_sorting(client):
    asc = client.get("/api/products", params={"sort": "price_asc"}).json()["items"]
    prices = [p["special_price"] or p["price"] for p in asc]
    assert prices == sorted(prices)

    desc = client.get("/api/products", params={"sort": "price_desc"}).json()["items"]
    prices = [p["special_price"] or p["price"] for p in desc]
    assert prices == sorted(prices, reverse=True)

    titles = [p["title"] for p in client.get("/api/products", params={"sort": "title"}).json()["items"]]
    assert titles == sorted(titles)


def test_pagination(client):
    page1 = client.get("/api/products", params={"page_size": 2, "page": 1}).json()
    page2 = client.get("/api/products", params={"page_size": 2, "page": 2}).json()
    assert page1["pages"] == 2
    assert page1["page_size"] == 2
    assert not {p["id"] for p in page1["items"]} & {p["id"] for p in page2["items"]}


def test_page_size_is_capped(client):
    assert client.get("/api/products", params={"page_size": 5000}).json()["page_size"] == 100


def test_facets(client):
    facets = client.get("/api/products/facets").json()
    assert facets["min_price"] == 5.0
    assert facets["max_price"] == 20.0  # discounted hardback, not its 30 list price
    assert facets["total"] == 4


def test_facets_respect_category(client):
    facets = client.get("/api/products/facets", params={"category_id": 3}).json()
    assert facets["total"] == 1
    assert facets["min_price"] == facets["max_price"] == 12.0


def test_product_detail_and_specs(client):
    data = client.get("/api/products/10").json()
    assert data["title"] == "Cheap Paperback"
    assert data["book_format"] == "Paperback"
    assert data["pages"] == 200
    assert data["publication_year"] == 2020
    assert sorted(data["category_ids"]) == [1, 2]


def test_product_detail_404_for_disabled(client):
    assert client.get("/api/products/14").status_code == 404
    assert client.get("/api/products/9999").status_code == 404


def test_related_products(client):
    related = client.get("/api/products/10/related").json()
    ids = {p["id"] for p in related}
    assert 10 not in ids
    assert ids <= {11, 12}


def test_compare_endpoint_is_not_shadowed_by_detail_route(client):
    """/api/products/compare must not be parsed as /api/products/{id}."""
    rows = client.get("/api/products/compare", params={"ids": "11,10"}).json()
    assert [r["id"] for r in rows] == [11, 10]  # requested order preserved

    assert client.get("/api/products/compare", params={"ids": ""}).json() == []
    assert client.get("/api/products/compare", params={"ids": "abc"}).status_code == 400
    # Disabled products are filtered out rather than 404-ing the whole request.
    assert client.get("/api/products/compare", params={"ids": "10,14"}).json()[0]["id"] == 10


# ---------- reviews ----------


def test_create_and_list_reviews_updates_aggregate(client):
    """Two ratings from two different browsers average out on the product."""
    from fastapi.testclient import TestClient
    import main

    assert client.post(
        "/api/products/10/reviews", json={"author": "Reader", "rating": 5, "text": "A thoroughly good read."}
    ).status_code == 201

    with TestClient(main.app) as other:
        assert other.post(
            "/api/products/10/reviews", json={"author": "Other", "rating": 3, "text": "It was fine, not great."}
        ).status_code == 201

    listing = client.get("/api/products/10/reviews").json()
    assert listing["total"] == 2
    assert listing["average"] == 4.0
    assert listing["breakdown"]["5"] == 1
    assert listing["breakdown"]["3"] == 1

    assert client.get("/api/products/10").json()["rating_avg"] == 4.0
    assert client.get("/api/products/10").json()["rating_count"] == 2


def test_one_review_per_session(client):
    """Replaying the review POST must not let one visitor move the average."""
    first = client.post(
        "/api/products/10/reviews", json={"author": "Spammer", "rating": 5, "text": "Amazing, buy it now!"}
    )
    assert first.status_code == 201

    for _ in range(3):
        repeat = client.post(
            "/api/products/10/reviews", json={"author": "Spammer", "rating": 5, "text": "Amazing, buy it now!"}
        )
        assert repeat.status_code == 409

    assert client.get("/api/products/10").json()["rating_count"] == 1


def test_review_validation(client):
    bad_rating = client.post(
        "/api/products/10/reviews", json={"author": "R", "rating": 9, "text": "x" * 20}
    )
    assert bad_rating.status_code == 422

    short_text = client.post(
        "/api/products/10/reviews", json={"author": "Reader", "rating": 4, "text": "short"}
    )
    assert short_text.status_code == 422


def test_review_on_missing_product(client):
    res = client.post(
        "/api/products/9999/reviews", json={"author": "Reader", "rating": 4, "text": "Nice book here."}
    )
    assert res.status_code == 404


def test_sort_by_rating_puts_unrated_last(client):
    top = client.post(
        "/api/products/13/reviews", json={"author": "Rana", "rating": 5, "text": "Great puzzle set."}
    )
    low = client.post(
        "/api/products/10/reviews", json={"author": "Rana", "rating": 2, "text": "Not for me at all."}
    )
    assert top.status_code == 201 and low.status_code == 201

    ids = [p["id"] for p in client.get("/api/products", params={"sort": "rating"}).json()["items"]]
    assert ids[0] == 13
    assert ids.index(13) < ids.index(10)
    # Unrated products fall behind both rated ones.
    assert ids.index(10) < ids.index(11)


# ---------- cart ----------


def test_cart_lifecycle(client):
    empty = client.get("/api/cart").json()
    assert empty["items"] == [] and empty["subtotal"] == 0

    cart = client.post("/api/cart/items", json={"product_id": 10, "qty": 2}).json()
    assert cart["subtotal"] == 10.0
    assert cart["items"][0]["quantity_available"] == 10

    cart = client.post("/api/cart/items", json={"product_id": 11, "qty": 1}).json()
    assert cart["subtotal"] == 30.0  # 2x5 + 1x20 (special price)

    cart = client.patch("/api/cart/items/10", json={"qty": 1}).json()
    assert cart["subtotal"] == 25.0

    cart = client.delete("/api/cart/items/11").json()
    assert cart["subtotal"] == 5.0
    assert len(cart["items"]) == 1


def test_cart_add_merges_quantity(client):
    client.post("/api/cart/items", json={"product_id": 10, "qty": 2})
    cart = client.post("/api/cart/items", json={"product_id": 10, "qty": 3}).json()
    assert len(cart["items"]) == 1
    assert cart["items"][0]["qty"] == 5


def test_cart_errors(client):
    assert client.post("/api/cart/items", json={"product_id": 9999, "qty": 1}).status_code == 404
    assert client.patch("/api/cart/items/10", json={"qty": 2}).status_code == 404
    assert client.post("/api/cart/items", json={"product_id": 10, "qty": 0}).status_code == 422


def test_cannot_add_out_of_stock_item(client):
    res = client.post("/api/cart/items", json={"product_id": 12, "qty": 1})
    assert res.status_code == 400
    assert "out of stock" in res.json()["detail"].lower()


def test_cart_quantity_is_capped_at_available_stock(client):
    """Product 11 has 5 on the shelf, so asking for 9 must land on 5, not 9."""
    cart = client.post("/api/cart/items", json={"product_id": 11, "qty": 9}).json()
    assert cart["items"][0]["qty"] == 5
    assert cart["items"][0]["quantity_available"] == 5


def test_repeated_adds_cannot_exceed_stock(client):
    client.post("/api/cart/items", json={"product_id": 11, "qty": 4})
    cart = client.post("/api/cart/items", json={"product_id": 11, "qty": 4}).json()
    assert cart["items"][0]["qty"] == 5


def test_patch_quantity_is_capped_at_available_stock(client):
    client.post("/api/cart/items", json={"product_id": 11, "qty": 1})
    cart = client.patch("/api/cart/items/11", json={"qty": 50}).json()
    assert cart["items"][0]["qty"] == 5


def test_carts_are_isolated_per_session(client):
    from fastapi.testclient import TestClient
    import main

    client.post("/api/cart/items", json={"product_id": 10, "qty": 1})
    with TestClient(main.app) as other:
        assert other.get("/api/cart").json()["items"] == []


# ---------- wishlist ----------


def test_wishlist_lifecycle(client):
    assert client.get("/api/wishlist").json()["items"] == []

    data = client.post("/api/wishlist/10").json()
    assert [p["id"] for p in data["items"]] == [10]

    # Adding twice must not duplicate.
    data = client.post("/api/wishlist/10").json()
    assert len(data["items"]) == 1

    assert client.delete("/api/wishlist/10").json()["items"] == []
    assert client.post("/api/wishlist/9999").status_code == 404


# ---------- auth & account ----------


def register(client, email="new@example.com", password="secret123", **extra):
    payload = {"name": "New Customer", "email": email, "password": password}
    payload.update(extra)
    return client.post("/api/auth/register", json=payload)


def test_register_login_logout(client):
    res = register(client, telephone="0791234567", newsletter=True)
    assert res.status_code == 200
    assert res.json()["email"] == "new@example.com"
    assert res.json()["newsletter"] is True

    assert client.get("/api/auth/me").json()["email"] == "new@example.com"

    client.post("/api/auth/logout")
    assert client.get("/api/auth/me").status_code == 401

    assert client.post(
        "/api/auth/login", json={"email": "new@example.com", "password": "secret123"}
    ).status_code == 200
    assert client.get("/api/auth/me").status_code == 200


def test_register_newsletter_opt_in_creates_subscriber(client, db):
    register(client, email="sub@example.com", newsletter=True)
    assert db.query(models.NewsletterSubscriber).filter_by(email="sub@example.com").count() == 1


def test_duplicate_email_rejected(client):
    register(client)
    assert register(client).status_code == 400


def test_login_with_wrong_password(client):
    register(client)
    res = client.post("/api/auth/login", json={"email": "new@example.com", "password": "wrong"})
    assert res.status_code == 401


def test_short_password_rejected(client):
    assert register(client, password="123").status_code == 422


def test_update_profile_and_password(client):
    register(client)
    res = client.patch(
        "/api/account/profile", json={"name": "Renamed", "telephone": "0799999999", "newsletter": False}
    )
    assert res.json()["name"] == "Renamed"
    assert res.json()["telephone"] == "0799999999"

    assert client.post(
        "/api/account/password", json={"current_password": "wrong", "new_password": "brandnew1"}
    ).status_code == 400

    assert client.post(
        "/api/account/password", json={"current_password": "secret123", "new_password": "brandnew1"}
    ).status_code == 200

    client.post("/api/auth/logout")
    assert client.post(
        "/api/auth/login", json={"email": "new@example.com", "password": "brandnew1"}
    ).status_code == 200


def test_account_endpoints_require_login(client):
    assert client.get("/api/account/addresses").status_code == 401
    assert client.patch("/api/account/profile", json={"name": "X X"}).status_code == 401


# ---------- address book ----------


ADDRESS_BODY = {
    "first_name": "Sami",
    "last_name": "Haddad",
    "address_1": "Building 5, Issa An-Nouri St",
    "city": "Amman",
    "country": "Jordan",
}


def test_address_crud(client):
    register(client)
    created = client.post("/api/account/addresses", json=ADDRESS_BODY)
    assert created.status_code == 201
    address_id = created.json()["id"]

    assert len(client.get("/api/account/addresses").json()) == 1

    updated = client.put(
        f"/api/account/addresses/{address_id}", json={**ADDRESS_BODY, "city": "Irbid"}
    )
    assert updated.json()["city"] == "Irbid"

    assert client.delete(f"/api/account/addresses/{address_id}").status_code == 200
    assert client.get("/api/account/addresses").json() == []
    assert client.delete(f"/api/account/addresses/{address_id}").status_code == 404


def test_only_one_default_address(client):
    register(client)
    first = client.post("/api/account/addresses", json={**ADDRESS_BODY, "is_default": True}).json()
    second = client.post("/api/account/addresses", json={**ADDRESS_BODY, "is_default": True}).json()

    rows = {a["id"]: a for a in client.get("/api/account/addresses").json()}
    assert rows[first["id"]]["is_default"] is False
    assert rows[second["id"]]["is_default"] is True


def test_cannot_touch_another_users_address(client):
    register(client, email="one@example.com")
    address_id = client.post("/api/account/addresses", json=ADDRESS_BODY).json()["id"]
    client.post("/api/auth/logout")

    register(client, email="two@example.com")
    assert client.get("/api/account/addresses").json() == []
    assert client.put(f"/api/account/addresses/{address_id}", json=ADDRESS_BODY).status_code == 404
    assert client.delete(f"/api/account/addresses/{address_id}").status_code == 404


# ---------- shipping, payment, coupons, totals ----------


def test_shipping_and_payment_methods(client):
    shipping = {m["code"]: m for m in client.get("/api/shipping-methods").json()}
    assert set(shipping) == {"amman", "outside", "pickup"}
    assert shipping["pickup"]["cost"] == 0.0

    # No online payment: every method is settled in person, on delivery or at the till.
    payment = {m["code"] for m in client.get("/api/payment-methods").json()}
    assert payment == {"cod", "card_on_delivery", "pay_in_store"}


def make_coupon(db, **kwargs):
    spec = {
        "code": "SAVE10",
        "description": "10% off",
        "discount_type": "percent",
        "value": 10.0,
        "min_subtotal": 0.0,
        "active": True,
    }
    spec.update(kwargs)
    coupon = models.Coupon(**spec)
    db.add(coupon)
    db.commit()
    return coupon


def test_totals_with_shipping(client):
    client.post("/api/cart/items", json={"product_id": 10, "qty": 2})  # 10 JOD
    totals = client.post("/api/checkout/totals", json={"shipping_method": "amman"}).json()
    assert totals["subtotal"] == 10.0
    assert totals["shipping_cost"] == 2.0
    assert totals["total"] == 12.0

    pickup = client.post("/api/checkout/totals", json={"shipping_method": "pickup"}).json()
    assert pickup["shipping_cost"] == 0.0
    assert pickup["total"] == 10.0


def test_free_shipping_threshold(client):
    client.post("/api/cart/items", json={"product_id": 11, "qty": 3})  # 60 JOD
    totals = client.post("/api/checkout/totals", json={"shipping_method": "amman"}).json()
    assert totals["shipping_cost"] == 0.0
    assert totals["total"] == 60.0


def test_percent_coupon(client, db):
    make_coupon(db)
    client.post("/api/cart/items", json={"product_id": 11, "qty": 1})  # 20 JOD
    totals = client.post("/api/checkout/totals", json={"shipping_method": "pickup", "coupon_code": "SAVE10"}).json()
    assert totals["discount"] == 2.0
    assert totals["total"] == 18.0


def test_fixed_coupon_and_case_insensitive_code(client, db):
    make_coupon(db, code="FIVEOFF", discount_type="fixed", value=5.0)
    client.post("/api/cart/items", json={"product_id": 11, "qty": 1})
    totals = client.post("/api/checkout/totals", json={"shipping_method": "pickup", "coupon_code": "fiveoff"}).json()
    assert totals["discount"] == 5.0
    assert totals["total"] == 15.0


def test_coupon_cannot_exceed_subtotal(client, db):
    make_coupon(db, code="HUGE", discount_type="fixed", value=999.0)
    client.post("/api/cart/items", json={"product_id": 10, "qty": 1})  # 5 JOD
    totals = client.post("/api/checkout/totals", json={"shipping_method": "pickup", "coupon_code": "HUGE"}).json()
    assert totals["discount"] == 5.0
    assert totals["total"] == 0.0


def test_coupon_minimum_subtotal_enforced(client, db):
    make_coupon(db, code="BIGSPEND", min_subtotal=100.0)
    client.post("/api/cart/items", json={"product_id": 10, "qty": 1})
    res = client.post("/api/checkout/totals", json={"shipping_method": "pickup", "coupon_code": "BIGSPEND"})
    assert res.status_code == 400
    assert "minimum" in res.json()["detail"].lower()


def test_inactive_and_unknown_coupons_rejected(client, db):
    make_coupon(db, code="DEAD", active=False)
    client.post("/api/cart/items", json={"product_id": 10, "qty": 1})
    assert client.post("/api/checkout/totals", json={"coupon_code": "DEAD"}).status_code == 400
    assert client.post("/api/checkout/totals", json={"coupon_code": "NOPE"}).status_code == 400


def test_exhausted_coupon_rejected(client, db):
    make_coupon(db, code="LASTONE", uses_remaining=0)
    client.post("/api/cart/items", json={"product_id": 10, "qty": 1})
    assert client.post("/api/checkout/totals", json={"coupon_code": "LASTONE"}).status_code == 400


def test_validate_coupon_endpoint(client, db):
    make_coupon(db)
    client.post("/api/cart/items", json={"product_id": 11, "qty": 1})
    res = client.get("/api/coupons/SAVE10").json()
    assert res["code"] == "SAVE10"
    assert res["discount"] == 2.0


def test_totals_on_empty_cart(client):
    assert client.post("/api/checkout/totals", json={}).status_code == 400


def test_unknown_shipping_method(client):
    client.post("/api/cart/items", json={"product_id": 10, "qty": 1})
    assert client.post("/api/checkout/totals", json={"shipping_method": "teleport"}).status_code == 400


# ---------- checkout ----------


def test_checkout_places_order(client, checkout_payload):
    client.post("/api/cart/items", json={"product_id": 10, "qty": 2})
    res = client.post("/api/checkout", json={**checkout_payload, "shipping_method": "pickup"})
    assert res.status_code == 200

    order = res.json()
    assert order["subtotal"] == 10.0
    assert order["total"] == 10.0
    assert order["payment_method"] == "Cash on Delivery"
    assert order["shipping_method"] == "Collect in store"
    assert order["city"] == "Amman"
    assert len(order["items"]) == 1

    assert client.get("/api/cart").json()["items"] == []


def test_checkout_does_not_decrement_stock(client, checkout_payload, db):
    """Inventory is closed out at the register, so the POS stays authoritative."""
    client.post("/api/cart/items", json={"product_id": 10, "qty": 3})
    client.post("/api/checkout", json={**checkout_payload, "shipping_method": "pickup"})
    db.expire_all()
    assert db.query(models.Product).filter_by(id=10).first().quantity == 10


def test_checkout_applies_coupon_and_decrements_uses(client, checkout_payload, db):
    make_coupon(db, code="ONESHOT", uses_remaining=1)
    client.post("/api/cart/items", json={"product_id": 11, "qty": 1})
    order = client.post(
        "/api/checkout", json={**checkout_payload, "shipping_method": "pickup", "coupon_code": "ONESHOT"}
    ).json()
    assert order["discount"] == 2.0
    assert order["total"] == 18.0

    db.expire_all()
    assert db.query(models.Coupon).filter_by(code="ONESHOT").first().uses_remaining == 0




def test_checkout_validation(client, checkout_payload):
    assert client.post("/api/checkout", json=checkout_payload).status_code == 400  # empty cart

    client.post("/api/cart/items", json={"product_id": 10, "qty": 1})
    assert client.post(
        "/api/checkout", json={**checkout_payload, "payment_method": "bitcoin"}
    ).status_code == 400
    assert client.post(
        "/api/checkout", json={**checkout_payload, "email": "not-an-email"}
    ).status_code == 422
    assert client.post("/api/checkout", json={**checkout_payload, "telephone": "1"}).status_code == 422


def test_checkout_newsletter_opt_in(client, checkout_payload, db):
    client.post("/api/cart/items", json={"product_id": 10, "qty": 1})
    client.post("/api/checkout", json={**checkout_payload, "shipping_method": "pickup", "newsletter": True})
    assert db.query(models.NewsletterSubscriber).filter_by(email="buyer@example.com").count() == 1


def test_order_history_and_detail(client, checkout_payload):
    client.post("/api/cart/items", json={"product_id": 10, "qty": 1})
    order_id = client.post("/api/checkout", json={**checkout_payload, "shipping_method": "pickup"}).json()["id"]

    orders = client.get("/api/orders").json()
    assert len(orders) == 1
    assert client.get(f"/api/orders/{order_id}").json()["id"] == order_id
    assert client.get("/api/orders/9999").status_code == 404


def test_orders_are_private_to_the_session(client, checkout_payload):
    from fastapi.testclient import TestClient
    import main

    client.post("/api/cart/items", json={"product_id": 10, "qty": 1})
    order_id = client.post("/api/checkout", json={**checkout_payload, "shipping_method": "pickup"}).json()["id"]

    with TestClient(main.app) as stranger:
        assert stranger.get("/api/orders").json() == []
        assert stranger.get(f"/api/orders/{order_id}").status_code == 404


def test_logged_in_orders_follow_the_account(client, checkout_payload):
    """An order placed while signed in stays visible from a different browser session."""
    from fastapi.testclient import TestClient
    import main

    register(client, email="loyal@example.com")
    client.post("/api/cart/items", json={"product_id": 10, "qty": 1})
    order_id = client.post("/api/checkout", json={**checkout_payload, "shipping_method": "pickup"}).json()["id"]

    with TestClient(main.app) as second_device:
        second_device.post("/api/auth/login", json={"email": "loyal@example.com", "password": "secret123"})
        assert order_id in {o["id"] for o in second_device.get("/api/orders").json()}


# ---------- stock notifications, newsletter, contact ----------


def test_notify_when_in_stock(client, db):
    res = client.post("/api/products/12/notify", json={"email": "waiting@example.com"})
    assert res.status_code == 201
    assert db.query(models.StockNotification).filter_by(product_id=12).count() == 1

    # Duplicate signup is a no-op rather than a second row.
    client.post("/api/products/12/notify", json={"email": "waiting@example.com"})
    assert db.query(models.StockNotification).filter_by(product_id=12).count() == 1


def test_notify_rejected_when_already_in_stock(client):
    assert client.post("/api/products/10/notify", json={"email": "a@example.com"}).status_code == 400
    assert client.post("/api/products/9999/notify", json={"email": "a@example.com"}).status_code == 404


def test_newsletter_subscribe_is_idempotent(client, db):
    assert client.post("/api/newsletter", json={"email": "news@example.com"}).status_code == 201
    client.post("/api/newsletter", json={"email": "news@example.com"})
    assert db.query(models.NewsletterSubscriber).filter_by(email="news@example.com").count() == 1
    assert client.post("/api/newsletter", json={"email": "bad"}).status_code == 422


def test_contact_form(client, db):
    res = client.post(
        "/api/contact",
        json={"name": "Sami", "email": "sami@example.com", "enquiry": "Do you ship to Irbid?"},
    )
    assert res.status_code == 201
    assert db.query(models.ContactMessage).count() == 1
    assert client.post("/api/contact", json={"name": "S", "email": "x", "enquiry": "hi"}).status_code == 422


# ---------- special orders ----------


REQUEST = {
    "name": "Lina Odeh",
    "email": "lina@example.com",
    "telephone": "0791234567",
    "title": "The Hidden Histories of Amman",
    "author": "N. Qasim",
    "quantity": 2,
    "notes": "Arabic edition if possible",
}


def test_special_request_is_created_for_anonymous_visitors(client):
    res = client.post("/api/special-requests", json=REQUEST)
    assert res.status_code == 201
    body = res.json()
    assert body["title"] == REQUEST["title"]
    assert body["status"] == "new"
    assert body["quantity"] == 2


def test_special_requests_are_scoped_to_the_visitor(client):
    client.post("/api/special-requests", json=REQUEST)
    assert len(client.get("/api/special-requests").json()) == 1

    # A different browser must not see it.
    with TestClient(main.app) as other:
        assert other.get("/api/special-requests").json() == []


def test_special_request_requires_a_title(client):
    res = client.post("/api/special-requests", json={**REQUEST, "title": ""})
    assert res.status_code == 422
