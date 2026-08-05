"""Tests for the staff-facing admin API."""

import pytest
from fastapi.testclient import TestClient

import admin
import database
import main
import models
import notifications

STAFF_PW = "staffpass123"
ADMIN_PW = "adminpass123"


@pytest.fixture
def staff_accounts(db):
    """One admin and one ordinary staff member."""
    db.add_all(
        [
            models.StaffUser(
                id=1, name="Owner", email="owner@readers.jo",
                password_hash=admin.hash_password(ADMIN_PW), role="admin", active=True,
            ),
            models.StaffUser(
                id=2, name="Clerk", email="clerk@readers.jo",
                password_hash=admin.hash_password(STAFF_PW), role="staff", active=True,
            ),
        ]
    )
    db.commit()


@pytest.fixture
def staff(client, staff_accounts):
    """A client logged in as ordinary staff."""
    res = client.post("/api/admin/auth/login", json={"username": "clerk@readers.jo", "password": STAFF_PW})
    assert res.status_code == 200
    return client


@pytest.fixture
def owner(client, staff_accounts):
    """A client logged in as an administrator."""
    res = client.post("/api/admin/auth/login", json={"username": "owner@readers.jo", "password": ADMIN_PW})
    assert res.status_code == 200
    return client


CHECKOUT = {
    "email": "buyer@example.com",
    "telephone": "0790000000",
    "first_name": "Sami",
    "last_name": "Haddad",
    "address_1": "Building 5",
    "city": "Amman",
    "shipping_method": "pickup",
}


def place_order(c, product_id=10, qty=1):
    c.post("/api/cart/items", json={"product_id": product_id, "qty": qty})
    res = c.post("/api/checkout", json=CHECKOUT)
    assert res.status_code == 200
    return res.json()["id"]


# ---------- authentication ----------


def test_login_and_me(client, staff_accounts):
    assert client.get("/api/admin/auth/me").status_code == 401

    res = client.post("/api/admin/auth/login", json={"username": "clerk@readers.jo", "password": STAFF_PW})
    assert res.status_code == 200
    assert res.json()["role"] == "staff"

    assert client.get("/api/admin/auth/me").json()["email"] == "clerk@readers.jo"

    client.post("/api/admin/auth/logout")
    assert client.get("/api/admin/auth/me").status_code == 401


def test_login_rejects_bad_password(client, staff_accounts):
    res = client.post("/api/admin/auth/login", json={"username": "clerk@readers.jo", "password": "nope"})
    assert res.status_code == 401


def test_deactivated_staff_cannot_log_in(client, staff_accounts, db):
    db.query(models.StaffUser).filter_by(email="clerk@readers.jo").update({"active": False})
    db.commit()
    res = client.post("/api/admin/auth/login", json={"username": "clerk@readers.jo", "password": STAFF_PW})
    assert res.status_code == 401


def test_deactivating_staff_kills_an_active_session(staff, db):
    assert staff.get("/api/admin/auth/me").status_code == 200
    db.query(models.StaffUser).filter_by(email="clerk@readers.jo").update({"active": False})
    db.commit()
    assert staff.get("/api/admin/auth/me").status_code == 401


def test_every_admin_route_requires_staff(client, staff_accounts):
    for path in [
        "/api/admin/dashboard",
        "/api/admin/orders",
        "/api/admin/reviews",
        "/api/admin/coupons",
        "/api/admin/products",
        "/api/admin/customers",
        "/api/admin/messages",
        "/api/admin/subscribers",
        "/api/admin/stock-alerts",
        "/api/admin/audit",
        "/api/admin/staff",
    ]:
        assert client.get(path).status_code == 401, f"{path} was reachable without login"


def test_customer_session_cannot_reach_the_admin(client, staff_accounts):
    """The critical boundary: a logged-in shopper is not staff."""
    client.post(
        "/api/auth/register",
        json={"name": "Shopper", "email": "shopper@example.com", "password": "secret123"},
    )
    assert client.get("/api/auth/me").status_code == 200  # genuinely logged in as a customer
    assert client.get("/api/admin/dashboard").status_code == 401
    assert client.get("/api/admin/orders").status_code == 401


def test_staff_role_cannot_use_admin_only_routes(staff):
    assert staff.get("/api/admin/audit").status_code == 403
    assert staff.get("/api/admin/staff").status_code == 403
    assert staff.post(
        "/api/admin/staff",
        json={"name": "New", "username": "new@readers.jo", "password": "password123"},
    ).status_code == 403


def test_admin_can_create_staff(owner):
    res = owner.post(
        "/api/admin/staff",
        json={"name": "New Clerk", "username": "new@readers.jo", "password": "password123", "role": "staff"},
    )
    assert res.status_code == 201
    assert res.json()["role"] == "staff"
    assert owner.post(
        "/api/admin/staff",
        json={"name": "Dup", "username": "new@readers.jo", "password": "password123"},
    ).status_code == 400


def test_staff_session_is_separate_from_customer_session(client, staff_accounts):
    """Logging out of the storefront must not log staff out, and vice versa."""
    client.post("/api/admin/auth/login", json={"username": "clerk@readers.jo", "password": STAFF_PW})
    client.post(
        "/api/auth/register",
        json={"name": "Shopper", "email": "shopper@example.com", "password": "secret123"},
    )
    client.post("/api/auth/logout")

    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/admin/auth/me").status_code == 200


# ---------- dashboard ----------


def test_dashboard_counts(staff):
    place_order(staff)
    data = staff.get("/api/admin/dashboard").json()
    assert data["orders_today"] == 1
    assert data["pending_orders"] == 1
    assert data["revenue_week"] == 5.0
    assert data["status_breakdown"]["placed"] == 1
    assert data["out_of_stock"] == 1  # the seeded sold-out title


def test_dashboard_excludes_cancelled_from_revenue(staff):
    order_id = place_order(staff)
    staff.patch(f"/api/admin/orders/{order_id}/status", json={"status": "cancelled"})
    assert staff.get("/api/admin/dashboard").json()["revenue_week"] == 0.0


# ---------- orders ----------


def test_order_list_and_detail(staff):
    order_id = place_order(staff, qty=2)

    listing = staff.get("/api/admin/orders").json()
    assert listing["total"] == 1
    assert listing["items"][0]["item_count"] == 2

    detail = staff.get(f"/api/admin/orders/{order_id}").json()
    assert detail["email"] == "buyer@example.com"
    assert detail["address_1"] == "Building 5"
    assert len(detail["items"]) == 1
    assert staff.get("/api/admin/orders/9999").status_code == 404


def test_order_filter_by_status(staff):
    first = place_order(staff)
    place_order(staff, product_id=11)
    staff.patch(f"/api/admin/orders/{first}/status", json={"status": "confirmed"})

    assert staff.get("/api/admin/orders", params={"status": "placed"}).json()["total"] == 1
    assert staff.get("/api/admin/orders", params={"status": "confirmed"}).json()["total"] == 1
    assert staff.get("/api/admin/orders", params={"status": "nonsense"}).status_code == 400


def test_order_search(staff):
    order_id = place_order(staff)
    assert staff.get("/api/admin/orders", params={"search": "buyer@example.com"}).json()["total"] == 1
    assert staff.get("/api/admin/orders", params={"search": "Haddad"}).json()["total"] == 1
    assert staff.get("/api/admin/orders", params={"search": str(order_id)}).json()["total"] == 1
    assert staff.get("/api/admin/orders", params={"search": "nobody"}).json()["total"] == 0


def test_order_status_workflow(staff):
    order_id = place_order(staff)
    for nxt in ["confirmed", "ready", "out_for_delivery", "completed"]:
        res = staff.patch(f"/api/admin/orders/{order_id}/status", json={"status": nxt})
        assert res.status_code == 200, res.text
        assert res.json()["status"] == nxt


def test_invalid_status_transitions_are_rejected(staff):
    order_id = place_order(staff)
    # Cannot skip straight from placed to delivered.
    assert staff.patch(
        f"/api/admin/orders/{order_id}/status", json={"status": "out_for_delivery"}
    ).status_code == 400
    # Cannot set the status it already has.
    assert staff.patch(f"/api/admin/orders/{order_id}/status", json={"status": "placed"}).status_code == 400
    # Unknown status.
    assert staff.patch(f"/api/admin/orders/{order_id}/status", json={"status": "shipped"}).status_code == 400


def test_completed_orders_are_terminal(staff):
    order_id = place_order(staff)
    for nxt in ["confirmed", "ready", "out_for_delivery", "completed"]:
        staff.patch(f"/api/admin/orders/{order_id}/status", json={"status": nxt})
    assert staff.patch(f"/api/admin/orders/{order_id}/status", json={"status": "cancelled"}).status_code == 400
    assert staff.patch(f"/api/admin/orders/{order_id}/status", json={"status": "ready"}).status_code == 400


def test_orders_can_be_cancelled_mid_flow(staff):
    order_id = place_order(staff)
    staff.patch(f"/api/admin/orders/{order_id}/status", json={"status": "confirmed"})
    assert staff.patch(
        f"/api/admin/orders/{order_id}/status", json={"status": "cancelled"}
    ).status_code == 200


def test_status_change_does_not_touch_stock(staff, db):
    """Inventory belongs to the POS; the admin workflow must never move it."""
    order_id = place_order(staff, qty=3)
    for nxt in ["confirmed", "ready", "out_for_delivery", "completed"]:
        staff.patch(f"/api/admin/orders/{order_id}/status", json={"status": nxt})
    db.expire_all()
    assert db.query(models.Product).filter_by(id=10).first().quantity == 10


def test_special_requests_reach_the_admin(staff):
    staff.post("/api/cart/items", json={"product_id": 10, "qty": 1})
    order_id = staff.post(
        "/api/checkout",
        json={**CHECKOUT, "special_requests": "Please gift wrap in plain paper.", "comment": "Ring the top bell."},
    ).json()["id"]

    detail = staff.get(f"/api/admin/orders/{order_id}").json()
    assert detail["special_requests"] == "Please gift wrap in plain paper."
    assert detail["comment"] == "Ring the top bell."
    assert detail["has_special_requests"] is True

    # Flagged in the list too, so staff spot it before opening the order.
    listing = staff.get("/api/admin/orders").json()
    assert listing["items"][0]["has_special_requests"] is True


def test_orders_without_requests_are_not_flagged(staff):
    place_order(staff)
    assert staff.get("/api/admin/orders").json()["items"][0]["has_special_requests"] is False
    assert staff.get(f"/api/admin/orders/1").json()["special_requests"] is None


def test_customer_sees_their_own_special_requests(staff):
    staff.post("/api/cart/items", json={"product_id": 10, "qty": 1})
    order_id = staff.post(
        "/api/checkout", json={**CHECKOUT, "special_requests": "Signed copy if possible."}
    ).json()["id"]
    assert staff.get(f"/api/orders/{order_id}").json()["special_requests"] == "Signed copy if possible."


def test_order_detail_carries_history_and_item_context(staff):
    order_id = place_order(staff, qty=2)

    staff.patch(f"/api/admin/orders/{order_id}/status", json={"status": "confirmed", "note": "stock checked"})
    detail = staff.get(f"/api/admin/orders/{order_id}").json()

    # History reads oldest-first as a narrative of what staff did.
    assert len(detail["history"]) == 1
    assert detail["history"][0]["action"] == "status_change"
    assert "placed -> confirmed" in detail["history"][0]["detail"]
    assert detail["history"][0]["staff_name"] == "Clerk"

    # Each line resolves back to the catalogue for the picker.
    item = detail["items"][0]
    assert item["isbn"] == "1111111111"
    assert item["author"] == "A. Writer"
    assert item["current_quantity"] == 10


def test_order_detail_reports_customer_lifetime_value(staff):
    place_order(staff)
    order_id = place_order(staff, product_id=11)
    detail = staff.get(f"/api/admin/orders/{order_id}").json()
    # Both orders share an email, so the guest is recognised across them.
    assert detail["customer_order_count"] == 2
    assert detail["customer_total_spent"] == 25.0


def test_cancelled_orders_are_excluded_from_lifetime_value(staff):
    first = place_order(staff)
    staff.patch(f"/api/admin/orders/{first}/status", json={"status": "cancelled"})
    order_id = place_order(staff, product_id=11)
    assert staff.get(f"/api/admin/orders/{order_id}").json()["customer_total_spent"] == 20.0


def test_staff_can_add_a_note_without_changing_status(staff):
    order_id = place_order(staff)
    res = staff.post(f"/api/admin/orders/{order_id}/notes", json={"note": "Called to confirm the address."})
    assert res.status_code == 201
    assert res.json()["status"] == "placed"

    history = res.json()["history"]
    assert history[-1]["action"] == "note"
    assert history[-1]["detail"] == "Called to confirm the address."

    assert staff.post(f"/api/admin/orders/{order_id}/notes", json={"note": ""}).status_code == 422
    assert staff.post("/api/admin/orders/9999/notes", json={"note": "x"}).status_code == 404


# ---------- review moderation ----------


def make_review(client, product_id=10, rating=5):
    return client.post(
        f"/api/products/{product_id}/reviews",
        json={"author": "Reader", "rating": rating, "text": "A thoroughly enjoyable read."},
    )


def test_review_moderation_updates_aggregates(staff):
    make_review(staff, rating=4)
    assert staff.get("/api/products/10").json()["rating_count"] == 1

    review_id = staff.get("/api/admin/reviews").json()["items"][0]["id"]

    hidden = staff.patch(f"/api/admin/reviews/{review_id}", json={"approved": False})
    assert hidden.status_code == 200
    assert staff.get("/api/products/10").json()["rating_count"] == 0
    assert staff.get("/api/products/10/reviews").json()["total"] == 0

    staff.patch(f"/api/admin/reviews/{review_id}", json={"approved": True})
    assert staff.get("/api/products/10").json()["rating_count"] == 1
    assert staff.get("/api/products/10").json()["rating_avg"] == 4.0


def test_deleting_a_review_recomputes_the_average(staff):
    make_review(staff, rating=5)
    with TestClient(main.app) as other:
        other.post(
            "/api/products/10/reviews",
            json={"author": "Second", "rating": 1, "text": "Did not enjoy this one at all."},
        )
    assert staff.get("/api/products/10").json()["rating_avg"] == 3.0

    review_id = staff.get("/api/admin/reviews").json()["items"][-1]["id"]
    assert staff.delete(f"/api/admin/reviews/{review_id}").status_code == 200

    product = staff.get("/api/products/10").json()
    assert product["rating_count"] == 1
    assert product["rating_avg"] in (1.0, 5.0)


def test_review_filter_and_titles(staff):
    make_review(staff)
    listing = staff.get("/api/admin/reviews", params={"approved": True}).json()
    assert listing["total"] == 1
    assert listing["items"][0]["product_title"] == "Cheap Paperback"
    assert staff.get("/api/admin/reviews", params={"approved": False}).json()["total"] == 0
    assert staff.patch("/api/admin/reviews/9999", json={"approved": True}).status_code == 404


# ---------- coupons ----------


COUPON = {"code": "spring20", "discount_type": "percent", "value": 20, "description": "Spring sale"}


def test_coupon_crud(staff):
    created = staff.post("/api/admin/coupons", json=COUPON)
    assert created.status_code == 201
    assert created.json()["code"] == "SPRING20"  # normalised
    coupon_id = created.json()["id"]

    assert len(staff.get("/api/admin/coupons").json()) == 1

    updated = staff.patch(f"/api/admin/coupons/{coupon_id}", json={**COUPON, "value": 25})
    assert updated.json()["value"] == 25

    assert staff.delete(f"/api/admin/coupons/{coupon_id}").status_code == 200
    assert staff.get("/api/admin/coupons").json() == []


def test_coupon_validation(staff):
    assert staff.post("/api/admin/coupons", json={**COUPON, "value": 150}).status_code == 400
    assert staff.post("/api/admin/coupons", json={**COUPON, "discount_type": "free"}).status_code == 400
    assert staff.post("/api/admin/coupons", json={**COUPON, "value": 0}).status_code == 422

    staff.post("/api/admin/coupons", json=COUPON)
    # Duplicate, differing only by case.
    assert staff.post("/api/admin/coupons", json={**COUPON, "code": "SPRING20"}).status_code == 400


def test_admin_created_coupon_works_at_checkout(staff):
    staff.post("/api/admin/coupons", json={**COUPON, "code": "TENOFF", "value": 10})
    staff.post("/api/cart/items", json={"product_id": 11, "qty": 1})  # 20 JOD
    totals = staff.post(
        "/api/checkout/totals", json={"shipping_method": "pickup", "coupon_code": "TENOFF"}
    ).json()
    assert totals["discount"] == 2.0


# ---------- catalogue ----------


def test_product_list_and_stock_filters(staff):
    assert staff.get("/api/admin/products").json()["total"] == 5  # includes the disabled one
    assert staff.get("/api/admin/products", params={"stock": "out"}).json()["total"] == 1
    # Two products sit at 1-5 units: the sale hardback (5) and the disabled draft (3).
    # The admin listing intentionally shows disabled products too.
    assert staff.get("/api/admin/products", params={"stock": "low"}).json()["total"] == 2
    assert staff.get("/api/admin/products", params={"search": "Puzzle"}).json()["total"] == 1


def test_product_update(staff):
    res = staff.patch("/api/admin/products/10", json={"price": 7.5, "publisher": "Vintage"})
    assert res.status_code == 200
    assert res.json()["price"] == 7.5
    assert staff.get("/api/products/10").json()["publisher"] == "Vintage"


def test_offer_price_must_be_below_regular_price(staff):
    assert staff.patch("/api/admin/products/10", json={"special_price": 99}).status_code == 400
    assert staff.patch("/api/admin/products/10", json={"special_price": 3}).status_code == 200


def test_product_update_writes_stock(staff, db):
    """Staff can correct stock between scheduled POS syncs."""
    res = staff.patch("/api/admin/products/10", json={"quantity": 42, "price": 6})
    assert res.status_code == 200
    assert res.json()["quantity"] == 42
    db.expire_all()
    after = db.query(models.Product).filter_by(id=10).first()
    assert after.quantity == 42
    assert after.price == 6


def test_stock_edit_changes_storefront_availability(staff):
    """Setting a sold-out title back in stock makes it purchasable again."""
    assert staff.post("/api/cart/items", json={"product_id": 12, "qty": 1}).status_code == 400
    staff.patch("/api/admin/products/12", json={"quantity": 5})
    assert staff.post("/api/cart/items", json={"product_id": 12, "qty": 1}).status_code == 200


def test_stock_cannot_go_negative(staff):
    assert staff.patch("/api/admin/products/10", json={"quantity": -1}).status_code == 422


def test_disabling_a_product_hides_it_from_the_storefront(staff):
    assert staff.get("/api/products/10").status_code == 200
    staff.patch("/api/admin/products/10", json={"status": False})
    assert staff.get("/api/products/10").status_code == 404


# ---------- customers, messages, audit ----------


def test_customer_list_includes_order_totals(client, staff_accounts):
    client.post(
        "/api/auth/register",
        json={"name": "Shopper", "email": "shopper@example.com", "password": "secret123"},
    )
    place_order(client)
    client.post("/api/auth/logout")

    client.post("/api/admin/auth/login", json={"username": "clerk@readers.jo", "password": STAFF_PW})
    rows = client.get("/api/admin/customers").json()
    assert len(rows) == 1
    assert rows[0]["order_count"] == 1
    assert rows[0]["total_spent"] == 5.0


def test_messages_listing_and_delete(staff):
    staff.post(
        "/api/contact",
        json={"name": "Sami", "email": "s@example.com", "enquiry": "Do you ship to Irbid?"},
    )
    rows = staff.get("/api/admin/messages").json()
    assert len(rows) == 1
    assert staff.delete(f"/api/admin/messages/{rows[0]['id']}").status_code == 200
    assert staff.get("/api/admin/messages").json() == []


def test_stock_alerts_listing(staff):
    staff.post("/api/products/12/notify", json={"email": "waiting@example.com"})
    rows = staff.get("/api/admin/stock-alerts").json()
    assert len(rows) == 1
    assert rows[0]["product_title"] == "Sold Out Novel"


def test_actions_are_audited(owner):
    order_id = place_order(owner)
    owner.patch(f"/api/admin/orders/{order_id}/status", json={"status": "confirmed", "note": "called customer"})
    owner.post("/api/admin/coupons", json=COUPON)

    entries = owner.get("/api/admin/audit").json()
    actions = {(e["action"], e["entity_type"]) for e in entries}
    assert ("status_change", "order") in actions
    assert ("create", "coupon") in actions

    status_entry = next(e for e in entries if e["action"] == "status_change")
    assert "placed -> confirmed" in status_entry["detail"]
    assert "called customer" in status_entry["detail"]
    assert status_entry["staff_name"] == "Owner"


# ---------- notification settings ----------


def test_notification_settings_require_admin(staff):
    assert staff.get("/api/admin/settings/notifications").status_code == 403


def test_notification_settings_defaults_are_off(owner):
    cfg = owner.get("/api/admin/settings/notifications").json()
    assert cfg["whatsapp_enabled"] is False
    assert cfg["ntfy_enabled"] is False
    assert cfg["whatsapp_ready"] is False
    assert cfg["ntfy_ready"] is False


def test_saving_settings_marks_channel_ready(owner):
    saved = owner.patch(
        "/api/admin/settings/notifications",
        json={"ntfy_enabled": True, "ntfy_topic": "readers-orders-test"},
    ).json()
    assert saved["ntfy_ready"] is True
    assert saved["ntfy_topic"] == "readers-orders-test"
    # Survives a reload rather than living only in the response.
    assert owner.get("/api/admin/settings/notifications").json()["ntfy_ready"] is True


def test_secrets_are_never_returned_and_blanks_do_not_wipe(owner):
    owner.patch(
        "/api/admin/settings/notifications",
        json={"twilio_account_sid": "AC123", "twilio_auth_token": "supersecret"},
    )
    cfg = owner.get("/api/admin/settings/notifications").json()
    assert cfg["twilio_auth_token_set"] is True
    assert "twilio_auth_token" not in cfg
    assert "supersecret" not in owner.get("/api/admin/settings/notifications").text

    # The form posts secrets back blank; that must not clear the stored token.
    owner.patch("/api/admin/settings/notifications", json={"twilio_auth_token": ""})
    assert owner.get("/api/admin/settings/notifications").json()["twilio_auth_token_set"] is True


def test_test_send_rejects_unconfigured(owner):
    res = owner.post("/api/admin/settings/notifications/test")
    assert res.status_code == 400


def test_settings_changes_are_audited_without_values(owner):
    owner.patch("/api/admin/settings/notifications", json={"twilio_auth_token": "topsecret"})
    entries = owner.get("/api/admin/audit").json()
    entry = next(e for e in entries if e["entity_type"] == "settings")
    assert "twilio_auth_token" in entry["detail"]
    assert "topsecret" not in entry["detail"]


def test_checkout_still_succeeds_when_provider_fails(owner, monkeypatch):
    """A dead provider must never cost the shop an order."""
    owner.patch(
        "/api/admin/settings/notifications",
        json={"ntfy_enabled": True, "ntfy_topic": "readers-orders-test"},
    )

    def explode(request):
        raise OSError("network down")

    monkeypatch.setattr(notifications, "_post", explode)
    order_id = place_order(owner)
    assert owner.get(f"/api/orders/{order_id}").status_code == 200


# ---------- special orders ----------


SPECIAL_REQUEST = {
    "name": "Lina Odeh",
    "email": "lina@example.com",
    "telephone": "0791234567",
    "title": "The Hidden Histories of Amman",
    "author": "N. Qasim",
}


def test_customer_request_shows_up_for_staff(staff):
    staff.post("/api/special-requests", json=SPECIAL_REQUEST)
    body = staff.get("/api/admin/special-requests").json()
    assert body["total"] == 1
    assert body["open_count"] == 1
    assert body["items"][0]["title"] == SPECIAL_REQUEST["title"]
    assert body["items"][0]["telephone"] == "0791234567"


def test_status_and_note_updates_persist(staff):
    staff.post("/api/special-requests", json=SPECIAL_REQUEST)
    request_id = staff.get("/api/admin/special-requests").json()["items"][0]["id"]

    updated = staff.patch(
        f"/api/admin/special-requests/{request_id}",
        json={"status": "sourcing", "staff_note": "asked the distributor"},
    ).json()
    assert updated["status"] == "sourcing"
    assert updated["staff_note"] == "asked the distributor"


def test_closed_requests_drop_out_of_the_open_filter(staff):
    staff.post("/api/special-requests", json=SPECIAL_REQUEST)
    request_id = staff.get("/api/admin/special-requests").json()["items"][0]["id"]
    staff.patch(f"/api/admin/special-requests/{request_id}", json={"status": "closed"})

    assert staff.get("/api/admin/special-requests?status=open").json()["total"] == 0
    # Still there when asked for explicitly.
    assert staff.get("/api/admin/special-requests").json()["total"] == 1
    assert staff.get("/api/admin/special-requests?status=closed").json()["total"] == 1


def test_unknown_status_filter_is_rejected(staff):
    assert staff.get("/api/admin/special-requests?status=nonsense").status_code == 400


def test_special_request_shows_on_the_dashboard(staff):
    staff.post("/api/special-requests", json=SPECIAL_REQUEST)
    assert staff.get("/api/admin/dashboard").json()["pending_special_requests"] == 1


def test_special_request_can_be_deleted(staff):
    staff.post("/api/special-requests", json=SPECIAL_REQUEST)
    request_id = staff.get("/api/admin/special-requests").json()["items"][0]["id"]
    assert staff.delete(f"/api/admin/special-requests/{request_id}").status_code == 200
    assert staff.get("/api/admin/special-requests").json()["total"] == 0
