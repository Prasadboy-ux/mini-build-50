"""Backend test suite for Solstice Roast Club (Premium Edition)."""
import pytest

from app import create_app
from app.config import TestConfig
from app.domain_seed import seed_domain
from app.extensions import db
from app.models import CoffeeProduct, Invoice, Order, Plan, Subscription, User
from app.security import _BUCKETS
from app.seed import ensure_users


@pytest.fixture
def app():
    _BUCKETS.clear()
    application = create_app(TestConfig)
    with application.app_context():
        db.create_all()
    yield application
    with application.app_context():
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


def login(client, email, password):
    return client.post("/api/auth/login", json={"email": email, "password": password})


def seed_all(app):
    with app.app_context():
        ensure_users()
        seed_domain()
        db.session.commit()


def test_health_home_and_static_demo(client):
    assert client.get("/health").get_json() == {"status": "ok", "app": "07-subscription"}
    home = client.get("/")
    assert home.status_code == 200
    assert b"Solstice" in home.data
    assert b"/demo/index.html" in home.data
    assert client.get("/demo/index.html").status_code == 200
    assert client.get("/media/coffee-roast.jpg").status_code == 200
    assert client.get("/media/../../app.py").status_code == 404


def test_csrf_protection_on_state_changing_requests():
    _BUCKETS.clear()
    application = create_app(TestConfig)
    application.config["WTF_CSRF_ENABLED"] = True
    with application.app_context():
        db.create_all()
    seed_all(application)
    c = application.test_client()
    token = c.get("/api/csrf").get_json()["csrf_token"]
    auth = c.post("/api/auth/login", json={"email": "customer@minibuild.local", "password": "CustomerPass123!"},
                  headers={"X-CSRFToken": token})
    assert auth.status_code == 200
    fresh = auth.get_json()["csrf_token"]
    payload = {"product_id": 1, "plan_id": 1, "grind": "whole", "quantity": 1}
    assert c.post("/api/subscriptions", json=payload).status_code == 400
    ok = c.post("/api/subscriptions", json=payload, headers={"X-CSRFToken": fresh})
    assert ok.status_code == 201


def test_catalog_and_server_pricing_endpoint(app, client):
    seed_all(app)
    cat = client.get("/api/catalog").get_json()
    assert len(cat["products"]) == 5
    assert len(cat["plans"]) == 3
    huila = next(p for p in cat["products"] if p["name"] == "Huila Reserve")
    weekly = next(pl for pl in cat["plans"] if pl["name"] == "Weekly")
    # 1600 * 2 * (1 - 0.10) = 2880
    quote = client.post("/api/pricing", json={"product_id": huila["id"], "plan_id": weekly["id"], "quantity": 2})
    assert quote.status_code == 200
    body = quote.get_json()
    assert body["list_amount_cents"] == 3200
    assert body["savings_cents"] == 320
    assert body["amount_cents"] == 2880


def test_member_subscription_lifecycle_and_permissions(app, client):
    seed_all(app)
    assert client.get("/api/subscriptions/me").status_code == 401
    login(client, "customer@minibuild.local", "CustomerPass123!")
    initial = client.get("/api/subscriptions/me").get_json()["subscriptions"]
    assert len(initial) == 2

    cat = client.get("/api/catalog").get_json()
    created = client.post("/api/subscriptions", json={
        "product_id": cat["products"][0]["id"],
        "plan_id": cat["plans"][0]["id"],
        "grind": "espresso",
        "quantity": 1,
    })
    assert created.status_code == 201
    sid = created.get_json()["subscription"]["id"]
    assert created.get_json()["invoice"]["status"] == "paid"
    assert created.get_json()["order"]["status"] == "scheduled"

    paused = client.patch(f"/api/subscriptions/{sid}", json={"status": "paused"})
    assert paused.status_code == 200
    assert paused.get_json()["subscription"]["status"] == "paused"

    cancelled = client.patch(f"/api/subscriptions/{sid}", json={"status": "cancelled"})
    assert cancelled.status_code == 200
    assert cancelled.get_json()["subscription"]["status"] == "cancelled"

    reactivate = client.patch(f"/api/subscriptions/{sid}", json={"status": "active"})
    assert reactivate.status_code == 409
    assert reactivate.get_json()["error"] == "subscription_cancelled"

    # Staff can list/renew subscriptions, but cannot access product/plan admin CRUD
    client.post("/api/auth/logout")
    login(client, "staff@minibuild.local", "StaffPass123!")
    assert client.get("/api/admin/subscriptions").status_code == 200
    assert client.get("/api/admin/invoices").status_code == 200
    assert client.post("/api/admin/products", json={}).status_code == 403
    assert client.post(f"/api/admin/subscriptions/{sid}/renew").status_code == 409

    # Active seeded subscription renews cleanly
    active_id = initial[0]["id"]
    renewed = client.post(f"/api/admin/subscriptions/{active_id}/renew")
    assert renewed.status_code == 201
    assert renewed.get_json()["order"]["status"] == "scheduled"


def test_admin_product_and_plan_crud_and_seed_idempotency(app, client):
    seed_all(app)
    with app.app_context():
        assert seed_domain() == 0
    login(client, "admin@minibuild.local", "AdminPass123!")
    prod = client.post("/api/admin/products", json={
        "name": "Pacamara Microlot",
        "origin": "El Salvador",
        "notes": "Blood orange, dark cocoa and almond finish",
        "bag_size_g": 250,
        "price_cents": 2200,
        "image": "coffee-beans.jpg",
    })
    assert prod.status_code == 201
    pid = prod.get_json()["product"]["id"]
    assert client.delete(f"/api/admin/products/{pid}").status_code == 200

    # Seeded coffee in active subscription cannot be deleted
    huila = CoffeeProduct.query.filter_by(name="Huila Reserve").first() if False else next(
        p for p in client.get("/api/admin/products").get_json()["items"] if p["name"] == "Huila Reserve"
    )
    assert client.delete(f"/api/admin/products/{huila['id']}").status_code == 409
