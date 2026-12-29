"""Backend test suite for Mill & Stock (Premium Edition)."""
import csv
import io
import pytest

from app import create_app
from app.config import TestConfig
from app.domain_seed import seed_domain
from app.extensions import db
from app.models import Ingredient, Purchase, StockMovement, Supplier, User
from app.security import _BUCKETS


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


def make_users(app):
    with app.app_context():
        users = {}
        for role in ("admin", "staff", "customer"):
            u = User(name=role.title(), email=f"{role}@example.com", role=role)
            u.set_password("StrongPass123!")
            db.session.add(u)
            users[role] = u
        db.session.commit()
        return {k: v.id for k, v in users.items()}


def seed(client):
    make_users(client.application)
    with client.application.app_context():
        seed_domain()
        db.session.commit()


def test_health_home_and_static_demo(client):
    assert client.get("/health").get_json() == {"status": "ok", "app": "06-inventory"}
    home = client.get("/")
    assert home.status_code == 200
    assert b"Mill &amp; Stock" in home.data or b"Mill & Stock" in home.data
    assert client.get("/demo/index.html").status_code == 200
    assert client.get("/media/hero-espresso.jpg").status_code == 200
    assert client.get("/media/../../app.py").status_code == 404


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


def test_duplicate_email_rejected(client):
    make_users(client.application)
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
    assert client.get("/api/auth/session").get_json() == {"user": None, "csrf_token": None}


def test_inactive_account_cannot_login(app, client):
    make_users(app)
    with app.app_context():
        db.session.query(User).filter_by(email="customer@example.com").one().is_active = False
        db.session.commit()
    res = login(client, "customer@example.com", "StrongPass123!")
    assert res.status_code == 403
    assert res.get_json()["error"] == "account_disabled"


def test_csrf_protection_on_state_changing_requests():
    _BUCKETS.clear()
    application = create_app(TestConfig)
    application.config["WTF_CSRF_ENABLED"] = True
    with application.app_context():
        db.create_all()
        u = User(name="Admin", email="admin@example.com", role="admin")
        u.set_password("StrongPass123!")
        db.session.add(u)
        db.session.commit()
    c = application.test_client()
    token = c.get("/api/csrf").get_json()["csrf_token"]
    auth = c.post("/api/auth/login", json={"email": "admin@example.com", "password": "StrongPass123!"},
                  headers={"X-CSRFToken": token})
    assert auth.status_code == 200
    fresh_token = auth.get_json()["csrf_token"]
    payload = {"name": "New Supplier", "lead_days": 2}
    assert c.post("/api/admin/suppliers", json=payload).status_code == 400
    assert c.post("/api/admin/suppliers", json=payload, headers={"X-CSRFToken": fresh_token}).status_code == 201
    assert c.get("/api/inventory").status_code == 200


def test_role_authorization(client):
    seed(client)
    assert client.get("/api/stock/movements").status_code == 401
    assert client.get("/api/admin/ingredients").status_code == 401
    assert client.post("/api/stock/movements", json={"ingredient_id": 1, "kind": "in", "quantity": 1}).status_code == 401

    login(client, "customer@example.com", "StrongPass123!")
    assert client.get("/api/inventory").status_code == 200
    assert client.get("/api/suppliers").status_code == 200
    assert client.get("/api/stock/movements").status_code == 403
    assert client.get("/api/admin/ingredients").status_code == 403
    assert client.get("/api/admin/suppliers").status_code == 403
    assert client.get("/api/admin/purchases").status_code == 403
    assert client.get("/api/inventory/export.csv").status_code == 403
    client.post("/api/auth/logout")

    login(client, "staff@example.com", "StrongPass123!")
    assert client.get("/api/stock/movements").status_code == 200
    assert client.get("/api/admin/purchases").status_code == 200
    assert client.get("/api/inventory/export.csv").status_code == 200
    assert client.get("/api/admin/ingredients").status_code == 403
    assert client.post("/api/admin/suppliers", json={"name": "Blocked"}).status_code == 403
    assert client.post("/api/admin/ingredients", json={}).status_code == 403
    client.post("/api/auth/logout")

    login(client, "admin@example.com", "StrongPass123!")
    assert client.get("/api/admin/ingredients").status_code == 200
    assert client.get("/api/admin/suppliers").status_code == 200


def test_seed_idempotent_alerts_and_valuation(app, client):
    seed(client)
    with app.app_context():
        assert Supplier.query.count() == 4
        assert Ingredient.query.count() == 16
        assert StockMovement.query.count() == 6
        assert Purchase.query.count() == 3
        assert seed_domain() == 0

    data = client.get("/api/inventory").get_json()
    assert len(data["ingredients"]) == 16
    assert len(data["summary"]["categories"]) == 5
    assert data["summary"]["pending_pos"] == 2
    assert data["summary"]["sku_count"] == 16
    expected_value = sum(round(i["current_qty"] * i["unit_cost_cents"]) for i in data["ingredients"])
    assert data["summary"]["valuation_cents"] == expected_value
    assert len(data["recent_movements"]) == 6
    for item in data["ingredients"]:
        assert item["is_low"] == (item["current_qty"] < item["par_level"])
        assert item["valuation_cents"] == round(item["current_qty"] * item["unit_cost_cents"])
    assert len(data["alerts"]) == data["summary"]["low_stock_count"]
    assert data["alerts"][0]["sku"] == "DAI-001"
    assert data["alerts"][0]["status"] == "critical"
    assert len(client.get("/api/suppliers").get_json()["items"]) == 4


def test_ingredient_crud(app, client):
    seed(client)
    login(client, "admin@example.com", "StrongPass123!")
    payload = {"sku": "PAN-099", "name": "Smoked Paprika", "category": "Pantry", "unit": "kg",
               "current_qty": 3.5, "par_level": 5, "unit_cost_cents": 1200}
    created = client.post("/api/admin/ingredients", json=payload)
    assert created.status_code == 201
    ing_id = created.get_json()["ingredient"]["id"]
    assert created.get_json()["ingredient"]["is_low"] is True
    assert created.get_json()["ingredient"]["valuation_cents"] == 4200

    assert client.post("/api/admin/ingredients", json=payload).status_code == 409
    updated = client.patch(f"/api/admin/ingredients/{ing_id}", json={"current_qty": 7, "name": "Paprika"})
    assert updated.status_code == 200
    assert updated.get_json()["ingredient"]["is_low"] is False
    assert updated.get_json()["ingredient"]["name"] == "Paprika"
    assert client.patch(f"/api/admin/ingredients/{ing_id}", json={"unit_cost_cents": -5}).status_code == 400
    assert client.patch("/api/admin/ingredients/9999", json={"name": "None"}).status_code == 404

    # An ingredient referenced by the seeded ledger cannot be deleted.
    linked = next(i for i in client.get("/api/inventory").get_json()["ingredients"] if i["sku"] == "COF-001")
    assert client.delete(f"/api/admin/ingredients/{linked['id']}").status_code == 409
    assert client.delete(f"/api/admin/ingredients/{ing_id}").status_code == 200
    assert client.delete(f"/api/admin/ingredients/{ing_id}").status_code == 404
    with app.app_context():
        assert db.session.get(Ingredient, ing_id) is None


def test_stock_movement_persistence_and_negative_prevention(app, client):
    seed(client)
    login(client, "staff@example.com", "StrongPass123!")
    ing = next(i for i in client.get("/api/inventory").get_json()["ingredients"] if i["sku"] == "BAK-002")
    start = ing["current_qty"]

    res = client.post("/api/stock/movements", json={"ingredient_id": ing["id"], "kind": "in",
                                                   "quantity": 8, "reason": "Delivery", "reference": "DEL-9"})
    assert res.status_code == 201
    assert res.get_json()["movement"]["quantity"] == 8
    assert res.get_json()["ingredient"]["current_qty"] == start + 8

    res = client.post("/api/stock/movements", json={"ingredient_id": ing["id"], "kind": "out",
                                                   "quantity": 3, "reason": "Bake"}
                      )
    assert res.status_code == 201
    assert res.get_json()["movement"]["quantity"] == -3

    res = client.post("/api/stock/movements", json={"ingredient_id": ing["id"], "kind": "adjust",
                                                   "quantity": -2.5, "reason": "Spoilage"})
    assert res.status_code == 201
    assert res.get_json()["movement"]["quantity"] == -2.5

    assert client.post("/api/stock/movements", json={"ingredient_id": ing["id"], "kind": "adjust",
                                                    "quantity": 0}).status_code == 400
    assert client.post("/api/stock/movements", json={"ingredient_id": ing["id"], "kind": "in",
                                                    "quantity": -1}).status_code == 400
    too_much = client.post("/api/stock/movements", json={"ingredient_id": ing["id"], "kind": "out",
                                                        "quantity": 1000})
    assert too_much.status_code == 400
    assert "quantity" in too_much.get_json()["fields"]
    assert client.post("/api/stock/movements", json={"ingredient_id": 9999, "kind": "in",
                                                    "quantity": 1}).status_code == 400

    with app.app_context():
        assert db.session.get(Ingredient, ing["id"]).current_qty == start + 8 - 3 - 2.5
        assert StockMovement.query.filter_by(ingredient_id=ing["id"]).count() == 3

    ledger = client.get("/api/stock/movements?kind=out").get_json()
    assert ledger["count"] >= 1
    assert all(m["kind"] == "out" and m["quantity"] < 0 for m in ledger["items"])
    assert client.get("/api/stock/movements?ingredient_id=abc").status_code == 400


def test_supplier_crud(app, client):
    seed(client)
    login(client, "admin@example.com", "StrongPass123!")
    payload = {"name": "Harbor Foods", "contact": "Lee Kim", "email": "lee@harbor.example", "lead_days": 4}
    created = client.post("/api/admin/suppliers", json=payload)
    assert created.status_code == 201
    sid = created.get_json()["supplier"]["id"]
    assert client.post("/api/admin/suppliers", json=payload).status_code == 409
    patched = client.patch(f"/api/admin/suppliers/{sid}", json={"lead_days": 6, "is_active": False})
    assert patched.status_code == 200
    assert patched.get_json()["supplier"]["lead_days"] == 6
    assert patched.get_json()["supplier"]["is_active"] is False
    assert client.get("/api/suppliers").get_json()["items"]
    assert all(s["id"] != sid for s in client.get("/api/suppliers").get_json()["items"])

    linked = client.get("/api/suppliers").get_json()["items"][0]
    assert client.delete(f"/api/admin/suppliers/{linked['id']}").status_code == 409
    assert client.delete(f"/api/admin/suppliers/{sid}").status_code == 200
    assert client.delete(f"/api/admin/suppliers/{sid}").status_code == 404


def test_purchase_creation_and_single_receive(app, client):
    seed(client)
    login(client, "staff@example.com", "StrongPass123!")
    ing = next(i for i in client.get("/api/inventory").get_json()["ingredients"] if i["sku"] == "PAN-003")
    supplier = client.get("/api/suppliers").get_json()["items"][0]
    before = ing["current_qty"]

    payload = {
        "po_number": "PO-2499", "supplier_id": supplier["id"], "ordered_date": "2026-12-27",
        "notes": "Rush order",
        "items": [{"ingredient_id": ing["id"], "quantity": 2.5, "unit_cost_cents": 4200}],
    }
    created = client.post("/api/admin/purchases", json=payload)
    assert created.status_code == 201
    purchase = created.get_json()["purchase"]
    assert purchase["total_cents"] == 10500
    assert purchase["status"] == "ordered"

    assert client.post("/api/admin/purchases", json=payload).status_code == 409
    bad = client.post("/api/admin/purchases", json={**payload, "po_number": "PO-2500", "items": [],
                                                   "ordered_date": "not-a-date"})
    assert bad.status_code == 400
    assert {"items", "ordered_date"} <= set(bad.get_json()["fields"])

    received = client.post(f"/api/admin/purchases/{purchase['id']}/receive")
    assert received.status_code == 200
    assert received.get_json()["purchase"]["status"] == "received"
    assert len(received.get_json()["movements"]) == 1
    assert received.get_json()["movements"][0]["reference"] == "PO-2499"
    assert received.get_json()["movements"][0]["quantity"] == 2.5

    second = client.post(f"/api/admin/purchases/{purchase['id']}/receive")
    assert second.status_code == 409
    assert second.get_json()["error"] == "conflict"

    with app.app_context():
        assert db.session.get(Ingredient, ing["id"]).current_qty == before + 2.5
        assert StockMovement.query.filter_by(reference="PO-2499").count() == 1
        assert db.session.get(Purchase, purchase["id"]).status == "received"
    assert client.post("/api/admin/purchases/9999/receive").status_code == 404


def test_csv_export(client):
    seed(client)
    assert client.get("/api/inventory/export.csv").status_code == 401
    login(client, "staff@example.com", "StrongPass123!")
    res = client.get("/api/inventory/export.csv")
    assert res.status_code == 200
    assert res.mimetype == "text/csv"
    assert "attachment" in res.headers["Content-Disposition"]
    rows = list(csv.DictReader(io.StringIO(res.get_data(as_text=True))))
    assert len(rows) == 16
    assert rows[0]["SKU"] == "BAK-001"
    assert "Valuation (cents)" in rows[0]
    inventory = client.get("/api/inventory").get_json()
    total = sum(int(r["Valuation (cents)"]) for r in rows)
    assert total == inventory["summary"]["valuation_cents"]
    assert int(res.headers["X-Inventory-Valuation-Cents"]) == total


def test_api_error_envelope(client):
    seed(client)
    login(client, "staff@example.com", "StrongPass123!")
    bad_json = client.post("/api/stock/movements", data="not json", content_type="application/json")
    assert bad_json.status_code == 400
    assert bad_json.get_json()["error"] == "validation_error"
    missing = client.get("/api/does-not-exist")
    assert missing.status_code == 404
    assert missing.get_json()["error"] == "not_found"
    wrong_method = client.delete("/api/inventory")
    assert wrong_method.status_code == 405
    assert wrong_method.get_json()["error"] == "method_not_allowed"
