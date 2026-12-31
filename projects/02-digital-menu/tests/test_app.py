"""Backend test suite for Verde Kitchen & Coffee (Premium Edition)."""
import pytest
from app import create_app
from app.config import TestConfig
from app.extensions import db
from app.models import (
    Category,
    ModifierGroup,
    ModifierOption,
    Order,
    OrderItem,
    OrderItemModifier,
    Product,
    User,
)
from app.security import _BUCKETS
from app.seed import ensure_users


@pytest.fixture
def app():
    _BUCKETS.clear()
    application = create_app(TestConfig)
    with application.app_context():
        db.create_all()
        yield application
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


def login(client, email, password):
    return client.post("/api/auth/login", json={"email": email, "password": password})


def make_users(app):
    with app.app_context():
        users = {}
        for role in ("admin", "staff", "customer"):
            user = User(name=role.title(), email=f"{role}@example.com", role=role)
            user.set_password("StrongPass123!")
            db.session.add(user)
            users[role] = user
        db.session.commit()
        return {k: v.id for k, v in users.items()}


def seed_data(app):
    with app.app_context():
        ensure_users()
        from app.domain_seed import seed_domain
        seed_domain()
        db.session.commit()


def catalog(client):
    return client.get("/api/catalog").get_json()


def product_by_name(client, name):
    return next(p for p in catalog(client)["products"] if p["name"] == name)


def option_by_name(product, name):
    for group in product["modifier_groups"]:
        for option in group["options"]:
            if option["name"] == name:
                return option
    raise AssertionError(f"Option {name} not found")


def checkout_payload(client):
    flat_white = product_by_name(client, "Verde Flat White")
    bun = product_by_name(client, "Cardamom Morning Bun")
    return {
        "customer_name": "Maya Chen",
        "customer_email": "Maya@Example.com",
        "notes": "Extra hot, please.",
        "items": [
            {"product_id": flat_white["id"], "quantity": 2,
             "modifier_option_ids": [option_by_name(flat_white, "Oat milk")["id"],
                                     option_by_name(flat_white, "Extra shot")["id"]]},
            {"product_id": bun["id"], "quantity": 1, "modifier_option_ids": []},
        ],
    }


# ---------- Core / auth ----------

def test_health_and_home(client):
    assert client.get("/health").get_json() == {"status": "ok", "app": "02-digital-menu"}
    home = client.get("/")
    assert home.status_code == 200
    assert b"Verde Kitchen &amp; Coffee" in home.data or b"Verde Kitchen" in home.data
    assert client.get("/demo/index.html").status_code == 200
    assert client.get("/media/latte-art.jpg").status_code == 200
    assert client.get("/media/../../app.py").status_code == 404
    assert client.get("/api/csrf").get_json()["csrf_token"]
    probe = client.get("/api/auth/session").get_json()
    assert probe == {"user": None, "csrf_token": None}


def test_registration_hashes_password_and_sets_customer_role(app, client):
    res = client.post("/api/auth/register", json={"name": "Jo", "email": "JO@Example.com", "password": "StrongPass123!"})
    assert res.status_code == 201
    body = res.get_json()
    assert body["user"]["role"] == "customer"
    assert body["csrf_token"]
    with app.app_context():
        user = db.session.query(User).filter_by(email="jo@example.com").one()
        assert user.password_hash != "StrongPass123!"
        assert user.check_password("StrongPass123!")


def test_duplicate_email_rejected(app, client):
    make_users(app)
    res = client.post("/api/auth/register", json={"name": "Jo", "email": "admin@example.com", "password": "StrongPass123!"})
    assert res.status_code == 409
    assert res.get_json()["error"] == "email_taken"


def test_login_failure_rate_limit_and_generic_error(client):
    make_users(client.application)
    for _ in range(5):
        res = login(client, "admin@example.com", "wrong-password")
        assert res.status_code == 401
        assert res.get_json()["message"] == "Invalid email or password."
    limited = login(client, "admin@example.com", "StrongPass123!")
    assert limited.status_code == 429
    assert limited.headers.get("Retry-After")
    assert limited.get_json()["error"] == "rate_limited"


def test_inactive_account_cannot_login(app, client):
    make_users(app)
    with app.app_context():
        db.session.query(User).filter_by(email="customer@example.com").one().is_active = False
        db.session.commit()
    res = login(client, "customer@example.com", "StrongPass123!")
    assert res.status_code == 403
    assert res.get_json()["error"] == "account_disabled"


def test_csrf_protection_on_state_changing_requests(client):
    _BUCKETS.clear()
    application = create_app(TestConfig)
    application.config["WTF_CSRF_ENABLED"] = True
    with application.app_context():
        db.create_all()
        u = User(name="Admin", email="admin@example.com", role="admin")
        u.set_password("StrongPass123!")
        db.session.add(u)
        db.session.commit()
        ensure_users()
        from app.domain_seed import seed_domain
        seed_domain()
        db.session.commit()
    c = application.test_client()
    token = c.get("/api/csrf").get_json()["csrf_token"]
    auth = c.post("/api/auth/login", json={"email": "admin@example.com", "password": "StrongPass123!"},
                  headers={"X-CSRFToken": token})
    assert auth.status_code == 200
    fresh = auth.get_json()["csrf_token"]
    payload = {"name": "Smoothie Bar", "description": "Fresh blends", "sort_order": 9}
    assert c.post("/api/admin/categories", json=payload).status_code == 400
    assert c.post("/api/admin/categories", json=payload, headers={"X-CSRFToken": fresh}).status_code == 201
    assert c.post("/api/orders", json={"customer_name": "A", "customer_email": "a@example.com", "items": []}).status_code == 400


def test_role_authorization(app, client):
    make_users(app)
    assert client.get("/api/admin/orders").status_code == 401
    assert client.get("/api/admin/catalog").status_code == 401
    assert client.patch("/api/admin/orders/1", json={"status": "ready"}).status_code == 401
    assert client.post("/api/admin/products", json={}).status_code == 401

    login(client, "customer@example.com", "StrongPass123!")
    assert client.get("/api/admin/orders").status_code == 403
    assert client.get("/api/admin/modifiers").status_code == 403
    assert client.post("/api/admin/categories", json={"name": "New"}).status_code == 403

    client.post("/api/auth/logout")
    login(client, "staff@example.com", "StrongPass123!")
    assert client.get("/api/admin/orders").status_code == 200
    assert client.get("/api/admin/catalog").status_code == 200
    assert client.post("/api/admin/categories", json={"name": "New"}).status_code == 403
    assert client.post("/api/admin/products", json={}).status_code == 403

    client.post("/api/auth/logout")
    login(client, "admin@example.com", "StrongPass123!")
    assert client.post("/api/admin/categories", json={"name": "New"}).status_code == 201


# ---------- Catalog & seed ----------

def test_seed_idempotent_catalog_and_orders(app, client):
    seed_data(app)
    with app.app_context():
        assert Category.query.count() == 3
        assert Product.query.count() == 8
        assert ModifierGroup.query.count() >= 8
        assert ModifierOption.query.count() >= 20
        assert Order.query.count() == 3
        from app.domain_seed import seed_domain
        assert seed_domain() == 0
        assert seed_domain() == 0
    data = catalog(client)
    assert len(data["categories"]) == 3
    assert len(data["products"]) == 8
    assert data["tax_rate"] == 0.085
    flat_white = product_by_name(client, "Verde Flat White")
    milk = next(g for g in flat_white["modifier_groups"] if g["name"] == "Milk choice")
    assert milk["required"] is True and milk["max_select"] == 1
    extras = next(g for g in flat_white["modifier_groups"] if g["name"] == "Extras")
    assert extras["required"] is False and extras["max_select"] == 2
    assert all(p["image"].endswith(".jpg") for p in data["products"])


# ---------- Checkout & tracking ----------

def test_checkout_server_side_price_tax_and_persistence(app, client):
    seed_data(app)
    payload = checkout_payload(client)
    res = client.post("/api/orders", json=payload)
    assert res.status_code == 201
    order = res.get_json()["order"]
    assert order["code"] == "VER-1004"  # seed created VER-1001..1003
    assert order["status"] == "new"
    assert order["customer_email"] == "maya@example.com"
    # Flat white 560 + oat 75 + extra shot 125 = 760 x2 = 1520; bun 480 = 2000 subtotal
    assert order["subtotal_cents"] == 2000
    assert order["tax_cents"] == 170
    assert order["total_cents"] == 2170
    assert len(order["items"]) == 2
    assert order["items"][0]["unit_price_cents"] == 760
    assert order["items"][0]["line_total_cents"] == 1520
    assert [m["name"] for m in order["items"][0]["modifiers"]] == ["Oat milk", "Extra shot"]

    with app.app_context():
        saved = db.session.get(Order, order["id"])
        assert saved.subtotal_cents == 2000 and saved.total_cents == 2170
        assert OrderItem.query.filter_by(order_id=saved.id).count() == 2
        assert OrderItemModifier.query.count() >= 2

    tracked = client.get("/api/orders/ver-1004")
    assert tracked.status_code == 200
    assert tracked.get_json()["order"]["code"] == "VER-1004"
    assert [s["status"] for s in tracked.get_json()["order"]["timeline"]] == ["new", "preparing", "ready", "completed"]
    assert client.get("/api/orders/VER-9999").status_code == 404


def test_checkout_ignores_client_prices_and_totals(app, client):
    seed_data(app)
    payload = checkout_payload(client)
    payload.update({"subtotal_cents": 1, "tax_cents": 0, "total_cents": 1})
    payload["items"][0]["unit_price_cents"] = 1
    payload["items"][0]["price_cents"] = 1
    order = client.post("/api/orders", json=payload).get_json()["order"]
    assert order["subtotal_cents"] == 2000
    assert order["total_cents"] == 2170


def test_checkout_unique_code_sequence(app, client):
    seed_data(app)
    first = client.post("/api/orders", json=checkout_payload(client)).get_json()["order"]["code"]
    second = client.post("/api/orders", json=checkout_payload(client)).get_json()["order"]["code"]
    assert first == "VER-1004"  # seed already created VER-1001..1003
    assert second == "VER-1005"


def test_checkout_rejects_missing_required_modifier(app, client):
    seed_data(app)
    payload = checkout_payload(client)
    flat_white = product_by_name(client, "Verde Flat White")
    payload["items"] = [{"product_id": flat_white["id"], "quantity": 1,
                         "modifier_option_ids": [option_by_name(flat_white, "Extra shot")["id"]]}]
    res = client.post("/api/orders", json=payload)
    assert res.status_code == 400
    assert res.get_json()["error"] == "validation_error"
    assert "Milk choice" in res.get_json()["fields"]["items[0]"]
    assert Order.query.count() == 3


def test_checkout_rejects_exceeding_max_select(app, client):
    seed_data(app)
    payload = checkout_payload(client)
    flat_white = product_by_name(client, "Verde Flat White")
    extra_ids = [o["id"] for g in flat_white["modifier_groups"] if g["name"] == "Extras" for o in g["options"]]
    payload["items"] = [{"product_id": flat_white["id"], "quantity": 1,
                         "modifier_option_ids": [option_by_name(flat_white, "Whole milk")["id"]] + extra_ids}]
    res = client.post("/api/orders", json=payload)
    assert res.status_code == 400
    assert "at most 2" in res.get_json()["fields"]["items[0]"]


def test_checkout_rejects_unknown_and_duplicate_modifiers(app, client):
    seed_data(app)
    payload = checkout_payload(client)
    flat_white = product_by_name(client, "Verde Flat White")
    whole = option_by_name(flat_white, "Whole milk")["id"]
    payload["items"][0]["modifier_option_ids"] = [whole, whole]
    assert client.post("/api/orders", json=payload).status_code == 400
    payload["items"][0]["modifier_option_ids"] = [whole, 99999]
    assert client.post("/api/orders", json=payload).status_code == 400
    assert Order.query.count() == 3


def test_checkout_rejects_unavailable_or_missing_product(app, client):
    seed_data(app)
    payload = checkout_payload(client)
    bun_id = payload["items"][1]["product_id"]
    payload["items"] = [{"product_id": 9999, "quantity": 1}]
    assert client.post("/api/orders", json=payload).status_code == 400
    assert login(client, "admin@minibuild.local", "AdminPass123!").status_code == 200
    admin_bun = client.get("/api/admin/catalog").get_json()["products"]
    bun_data = next(p for p in admin_bun if p["id"] == bun_id)
    assert client.put(f"/api/admin/products/{bun_id}", json={**bun_data, "is_available": False}).status_code == 200
    payload["items"] = [{"product_id": bun_id, "quantity": 1}]
    res = client.post("/api/orders", json=payload)
    assert res.status_code == 400
    assert "not currently available" in res.get_json()["fields"]["items[0]"]


def test_checkout_rejects_invalid_customer_fields_and_quantities(app, client):
    seed_data(app)
    bad = client.post("/api/orders", json={"customer_name": "A", "customer_email": "bad", "items": []})
    assert bad.status_code == 400
    assert set(bad.get_json()["fields"]) >= {"customer_name", "customer_email", "items"}
    payload = checkout_payload(client)
    payload["items"][0]["quantity"] = 0
    res = client.post("/api/orders", json=payload)
    assert res.status_code == 400
    assert "items[0].quantity" in res.get_json()["fields"]
    payload["items"][0]["quantity"] = 1
    payload["items"] = "not-a-list"
    assert client.post("/api/orders", json=payload).status_code == 400
    assert Order.query.count() == 3


# ---------- Admin orders ----------

def test_admin_order_status_updates(app, client):
    seed_data(app)
    assert login(client, "staff@minibuild.local", "StaffPass123!").status_code == 200
    orders = client.get("/api/admin/orders").get_json()["items"]
    assert len(orders) == 3
    target = next(o for o in orders if o["code"] == "VER-1001")
    for status in ("preparing", "ready", "completed", "cancelled", "new"):
        res = client.patch(f"/api/admin/orders/{target['id']}", json={"status": status})
        assert res.status_code == 200
        assert res.get_json()["order"]["status"] == status
    cancelled = client.patch(f"/api/admin/orders/{target['id']}", json={"status": "cancelled"}).get_json()["order"]
    assert all(not step["done"] for step in cancelled["timeline"])
    assert client.patch(f"/api/admin/orders/{target['id']}", json={"status": "unknown"}).status_code == 400
    assert client.patch("/api/admin/orders/9999", json={"status": "ready"}).status_code == 404


# ---------- Admin catalog CRUD ----------

def test_category_crud_and_conflicts(app, client):
    make_users(app)
    login(client, "admin@example.com", "StrongPass123!")
    created = client.post("/api/admin/categories", json={"name": "Seasonal", "description": "Limited runs", "sort_order": 4})
    assert created.status_code == 201
    cat = created.get_json()["category"]
    assert client.get("/api/catalog").get_json()["categories"][-1]["name"] == "Seasonal"
    assert client.post("/api/admin/categories", json={"name": "seasonal"}).status_code == 409
    assert client.put(f"/api/admin/categories/{cat['id']}", json={"name": "Seasonal", "description": "Updated"}).status_code == 200
    assert client.get("/api/catalog").get_json()["categories"][-1]["description"] == "Updated"
    prod = client.post("/api/admin/products", json={"category_id": cat["id"], "name": "Herb Fizz",
                                                   "description": "Bright herbal sparkling infusion.",
                                                   "price_cents": 525, "image": "iced-latte.jpg"}).get_json()["product"]
    assert client.delete(f"/api/admin/categories/{cat['id']}").status_code == 409
    assert client.delete(f"/api/admin/products/{prod['id']}").status_code == 200
    assert client.delete(f"/api/admin/categories/{cat['id']}").status_code == 200
    assert client.delete(f"/api/admin/categories/{cat['id']}").status_code == 404


def test_product_crud_image_allowlist_and_admin_catalog(app, client):
    seed_data(app)
    assert login(client, "admin@minibuild.local", "AdminPass123!").status_code == 200
    cat_id = catalog(client)["categories"][0]["id"]
    bad_image = client.post("/api/admin/products", json={"category_id": cat_id, "name": "Bad Image",
                                                        "description": "A drink with an invalid photo.",
                                                        "price_cents": 500, "image": "../../secret.jpg"})
    assert bad_image.status_code == 400
    assert "image" in bad_image.get_json()["fields"]
    bad_cat = client.post("/api/admin/products", json={"category_id": 9999, "name": "Bad Cat",
                                                      "description": "A drink with an invalid category.",
                                                      "price_cents": 500, "image": "coffee-cup.jpg"})
    assert bad_cat.status_code == 400
    assert "category_id" in bad_cat.get_json()["fields"]
    created = client.post("/api/admin/products", json={"category_id": cat_id, "name": "Garden Spritz",
                                                      "description": "Cucumber, mint and sparkling water.",
                                                      "price_cents": 650, "image": "iced-latte.jpg"})
    assert created.status_code == 201
    pid = created.get_json()["product"]["id"]
    assert product_by_name(client, "Garden Spritz")["price_cents"] == 650
    updated = client.put(f"/api/admin/products/{pid}", json={"category_id": cat_id, "name": "Garden Spritz",
                                                            "description": "Cucumber, mint and lime.",
                                                            "price_cents": 675, "image": "iced-latte.jpg",
                                                            "is_available": False})
    assert updated.status_code == 200
    assert updated.get_json()["product"]["is_available"] is False
    assert all(p["name"] != "Garden Spritz" for p in catalog(client)["products"])
    admin_prods = client.get("/api/admin/catalog").get_json()["products"]
    assert any(p["name"] == "Garden Spritz" and p["is_available"] is False for p in admin_prods)
    assert client.delete(f"/api/admin/products/{pid}").status_code == 200
    assert client.delete(f"/api/admin/products/{pid}").status_code == 404


def test_modifier_group_and_option_crud(app, client):
    seed_data(app)
    assert login(client, "admin@minibuild.local", "AdminPass123!").status_code == 200
    pid = product_by_name(client, "Cold Brew Tonic")["id"]
    group = client.post("/api/admin/modifiers/groups", json={"product_id": pid, "name": "Sweetener",
                                                            "required": False, "max_select": 1, "sort_order": 5})
    assert group.status_code == 201
    gid = group.get_json()["group"]["id"]
    assert client.post("/api/admin/modifiers/groups", json={"product_id": 9999, "name": "Invalid"}).status_code == 400
    assert client.put(f"/api/admin/modifiers/groups/{gid}", json={"product_id": pid, "name": "Sweetener",
                                                                 "required": True, "max_select": 2}).status_code == 200
    assert client.get("/api/catalog").get_json()["products"]
    opt = client.post("/api/admin/modifiers/options", json={"group_id": gid, "name": "Maple", "price_cents": 50})
    assert opt.status_code == 201
    oid = opt.get_json()["option"]["id"]
    assert client.post("/api/admin/modifiers/options", json={"group_id": 9999, "name": "Invalid"}).status_code == 400
    assert client.put(f"/api/admin/modifiers/options/{oid}", json={"group_id": gid, "name": "Maple syrup",
                                                                  "price_cents": 75}).status_code == 200
    groups = client.get("/api/admin/modifiers").get_json()["items"]
    assert any(g["id"] == gid and g["options"][0]["name"] == "Maple syrup" for g in groups)
    assert client.delete(f"/api/admin/modifiers/options/{oid}").status_code == 200
    assert client.delete(f"/api/admin/modifiers/options/{oid}").status_code == 404
    assert client.delete(f"/api/admin/modifiers/groups/{gid}").status_code == 200
    assert client.delete(f"/api/admin/modifiers/groups/{gid}").status_code == 404


def test_order_history_survives_catalog_deletion(app, client):
    seed_data(app)
    order = client.post("/api/orders", json=checkout_payload(client)).get_json()["order"]
    assert login(client, "admin@minibuild.local", "AdminPass123!").status_code == 200
    bun = product_by_name(client, "Cardamom Morning Bun")
    flat_white = product_by_name(client, "Verde Flat White")
    assert client.delete(f"/api/admin/products/{bun['id']}").status_code == 200
    milk_group = next(g for g in flat_white["modifier_groups"] if g["name"] == "Milk choice")
    oat = next(o for o in milk_group["options"] if o["name"] == "Oat milk")
    assert client.delete(f"/api/admin/modifiers/options/{oat['id']}").status_code == 200
    with app.app_context():
        assert OrderItem.query.filter_by(order_id=order["id"]).count() == 2
    tracked = client.get(f"/api/orders/{order['code']}").get_json()["order"]
    assert tracked["total_cents"] == order["total_cents"]
    assert any(m["name"] == "Oat milk" and m["option_id"] is None
               for i in tracked["items"] for m in i["modifiers"])


# ---------- Error envelope ----------

def test_api_error_envelope(client):
    bad_json = client.post("/api/orders", data="not json", content_type="application/json")
    assert bad_json.status_code == 400
    assert bad_json.get_json()["error"] == "validation_error"
    missing = client.get("/api/does-not-exist")
    assert missing.status_code == 404
    assert missing.get_json()["error"] == "not_found"
    wrong_method = client.delete("/api/catalog")
    assert wrong_method.status_code == 405
    assert wrong_method.get_json()["error"] == "method_not_allowed"
