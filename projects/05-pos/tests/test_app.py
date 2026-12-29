"""Backend test suite for Counter OS (Premium Edition)."""
import csv
import io
from datetime import datetime, time, timedelta

import pytest

from app import create_app
from app.config import TestConfig
from app.core_models import utcnow
from app.extensions import db
from app.models import DiscountCode, Product, Sale, SaleItem, User
from app.routes import create_sale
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


def make_catalogue(app):
    with app.app_context():
        items = [
            Product(sku="ESP-03", name="Flat White", category="Espresso", price_cents=525, sort_order=1),
            Product(sku="BAK-01", name="Butter Croissant", category="Bakery", price_cents=425, sort_order=2),
            Product(sku="FLT-01", name="Batch Brew", category="Filter", price_cents=375, sort_order=3),
            Product(sku="OLD-01", name="Retired Latte", category="Espresso", price_cents=599,
                    is_active=False, sort_order=4),
        ]
        db.session.add_all(items)
        db.session.add_all([
            DiscountCode(code="STAFF20", percent_off=20),
            DiscountCode(code="MORNING10", percent_off=10),
            DiscountCode(code="OFF0", percent_off=0, is_active=False),
        ])
        db.session.commit()
        return {p.sku: p.id for p in items}


def sale_payload(pids, discount_code=None, payment_method="card"):
    body = {"items": [{"product_id": pid, "quantity": 1} for pid in pids],
            "payment_method": payment_method}
    if discount_code is not None:
        body["discount_code"] = discount_code
    return body


def test_health_and_home(client):
    assert client.get("/health").get_json() == {"status": "ok", "app": "05-pos"}
    home = client.get("/")
    assert home.status_code == 200
    assert b"Counter OS" in home.data
    assert b"/demo/index.html" in home.data
    assert client.get("/demo/index.html").status_code == 200
    assert client.get("/media/hero-espresso.jpg").status_code == 200
    assert client.get("/media/../../app.py").status_code == 404


def test_registration_hashes_password_and_sets_customer_role(app, client):
    res = client.post("/api/auth/register", json={"name": "Jo", "email": "JO@Example.com",
                                                  "password": "StrongPass123!"})
    assert res.status_code == 201
    assert res.get_json()["user"]["role"] == "customer"
    assert res.get_json()["csrf_token"]
    with app.app_context():
        user = db.session.query(User).filter_by(email="jo@example.com").one()
        assert user.password_hash != "StrongPass123!"
        assert user.check_password("StrongPass123!")


def test_duplicate_email_rejected(app, client):
    make_users(app)
    res = client.post("/api/auth/register", json={"name": "Jo", "email": "admin@example.com",
                                                  "password": "StrongPass123!"})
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


def test_csrf_protection_on_state_changing_requests():
    _BUCKETS.clear()
    application = create_app(TestConfig)
    application.config["WTF_CSRF_ENABLED"] = True
    with application.app_context():
        db.create_all()
        u = User(name="Admin", email="admin@example.com", role="admin")
        u.set_password("StrongPass123!")
        db.session.add(u)
        db.session.add(Product(sku="ESP-01", name="Double Espresso", category="Espresso", price_cents=350))
        db.session.commit()
    c = application.test_client()
    token = c.get("/api/csrf").get_json()["csrf_token"]
    auth = c.post("/api/auth/login", json={"email": "admin@example.com", "password": "StrongPass123!"},
                  headers={"X-CSRFToken": token})
    assert auth.status_code == 200
    fresh_token = auth.get_json()["csrf_token"]
    payload = sale_payload([1])
    assert c.post("/api/sales", json=payload).status_code == 400
    good = c.post("/api/sales", json=payload, headers={"X-CSRFToken": fresh_token})
    assert good.status_code == 201
    assert c.post("/api/sales/1/void", headers={"X-CSRFToken": fresh_token}).status_code == 200


def test_role_authorization(app, client):
    make_users(app)
    pids = make_catalogue(app)
    assert client.get("/api/sales").status_code == 401
    assert client.post("/api/sales", json=sale_payload([pids["ESP-03"]])).status_code == 401
    assert client.get("/api/closing").status_code == 401
    assert client.get("/api/admin/products").status_code == 401

    login(client, "customer@example.com", "StrongPass123!")
    assert client.post("/api/sales", json=sale_payload([pids["ESP-03"]])).status_code == 403
    assert client.get("/api/sales").status_code == 403
    assert client.get("/api/closing").status_code == 403
    assert client.get("/api/closing/export.csv").status_code == 403
    assert client.get("/api/admin/products").status_code == 403
    assert client.get("/api/admin/discounts").status_code == 403
    client.post("/api/auth/logout")

    login(client, "staff@example.com", "StrongPass123!")
    sale = client.post("/api/sales", json=sale_payload([pids["ESP-03"]])).get_json()["sale"]
    assert client.get("/api/sales").status_code == 200
    assert client.get("/api/closing").status_code == 200
    assert client.post(f"/api/sales/{sale['id']}/void").status_code == 403
    assert client.post("/api/admin/products", json={"sku": "NEW-1", "name": "New", "category": "Bar",
                                                    "price_cents": 400}).status_code == 403
    assert client.post("/api/admin/discounts", json={"code": "NEW10", "percent_off": 10}).status_code == 403
    client.post("/api/auth/logout")

    login(client, "admin@example.com", "StrongPass123!")
    assert client.post(f"/api/sales/{sale['id']}/void").status_code == 200
    assert client.get("/api/admin/products").status_code == 200
    assert client.get("/api/admin/discounts").status_code == 200


def test_public_products_catalogue_and_admin_crud(app, client):
    make_users(app)
    pids = make_catalogue(app)
    public = client.get("/api/products").get_json()
    assert len(public["products"]) == 3
    assert "OLD-01" not in [p["sku"] for p in public["products"]]
    assert set(public["categories"]) == {"Espresso", "Bakery", "Filter"}
    assert {d["code"]: d["percent_off"] for d in public["discounts"]} == {"STAFF20": 20, "MORNING10": 10}

    login(client, "admin@example.com", "StrongPass123!")
    admin_items = client.get("/api/admin/products").get_json()["items"]
    assert len(admin_items) == 4
    created = client.post("/api/admin/products", json={"sku": "RTL-02", "name": "Decaf Beans",
                                                       "category": "Retail", "price_cents": 1900,
                                                       "sort_order": 5})
    assert created.status_code == 201
    pid = created.get_json()["product"]["id"]
    assert client.post("/api/admin/products", json={"sku": "RTL-02", "name": "Dup",
                                                    "category": "Retail", "price_cents": 100}).status_code == 409
    assert client.patch(f"/api/admin/products/{pid}", json={"price_cents": 2050,
                                                            "is_active": False}).status_code == 200
    assert client.get("/api/products").get_json()["products"][-1]["sku"] != "RTL-02"
    assert client.put(f"/api/admin/products/{pid}", json={"sku": "RTL-02", "name": "Decaf Beans 250g",
                                                          "category": "Retail", "price_cents": 2100,
                                                          "is_active": True, "sort_order": 5}).status_code == 200
    assert client.get("/api/products").get_json()["products"][-1]["price_cents"] == 2100

    # Deleting a product preserves receipt line snapshots.
    staff_ids = {}
    with app.app_context():
        staff_ids["staff"] = db.session.query(User).filter_by(role="staff").one().id
    client.post("/api/auth/logout")
    login(client, "staff@example.com", "StrongPass123!")
    receipt = client.post("/api/sales", json=sale_payload([pids["ESP-03"]])).get_json()["sale"]
    client.post("/api/auth/logout")
    login(client, "admin@example.com", "StrongPass123!")
    assert client.delete(f"/api/admin/products/{pids['ESP-03']}").status_code == 200
    assert client.delete(f"/api/admin/products/{pids['ESP-03']}").status_code == 404
    with app.app_context():
        item = db.session.query(SaleItem).filter_by(sale_id=receipt["id"]).one()
        assert item.product_id is None
        assert item.product_name == "Flat White"
        assert item.unit_price_cents == 525


def test_discount_crud_and_validation(client):
    make_users(client.application)
    login(client, "admin@example.com", "StrongPass123!")
    created = client.post("/api/admin/discounts", json={"code": "lunch15", "percent_off": 15})
    assert created.status_code == 201
    assert created.get_json()["discount"]["code"] == "LUNCH15"
    did = created.get_json()["discount"]["id"]
    assert client.post("/api/admin/discounts", json={"code": "LUNCH15", "percent_off": 5}).status_code == 409
    assert client.patch(f"/api/admin/discounts/{did}", json={"percent_off": 101}).status_code == 400
    assert client.patch(f"/api/admin/discounts/{did}", json={"percent_off": 12, "is_active": False}).status_code == 200
    assert "LUNCH15" not in [d["code"] for d in client.get("/api/products").get_json()["discounts"]]
    assert client.patch("/api/admin/discounts/999", json={"percent_off": 5}).status_code == 404
    assert client.delete(f"/api/admin/discounts/{did}").status_code == 200


def test_authoritative_sale_math_with_discount_and_tax(app, client):
    make_users(app)
    pids = make_catalogue(app)
    login(client, "staff@example.com", "StrongPass123!")
    body = {"items": [{"product_id": pids["ESP-03"], "quantity": 2},
                      {"product_id": pids["BAK-01"], "quantity": 1}],
            "discount_code": "staff20", "payment_method": "mobile"}
    res = client.post("/api/sales", json=body)
    assert res.status_code == 201
    sale = res.get_json()["sale"]
    assert sale["subtotal_cents"] == 1475
    assert sale["discount_cents"] == 295
    assert sale["discount_code"] == "STAFF20"
    assert sale["tax_cents"] == 100
    assert sale["total_cents"] == 1280
    assert sale["payment_method"] == "mobile"
    assert sale["status"] == "completed"
    assert sale["receipt_no"].startswith("R-")
    with app.app_context():
        persisted = db.session.get(Sale, sale["id"])
        assert persisted.total_cents == 1280
        assert len(persisted.items) == 2


def test_authoritative_sale_math_without_discount_and_rounding(client):
    make_users(client.application)
    pids = make_catalogue(client.application)
    login(client, "staff@example.com", "StrongPass123!")
    sale = client.post("/api/sales", json={"items": [{"product_id": pids["ESP-03"], "quantity": 2},
                                                     {"product_id": pids["BAK-01"], "quantity": 1}]}).get_json()["sale"]
    assert sale["discount_cents"] == 0
    assert sale["tax_cents"] == 125
    assert sale["total_cents"] == 1600
    assert sale["payment_method"] == "card"

    # 10% of 375 -> 38 (half-up), 337 * 8.5% -> 29, total 366
    rounded = client.post("/api/sales", json={"items": [{"product_id": pids["FLT-01"], "quantity": 1}],
                                              "discount_code": "MORNING10"}).get_json()["sale"]
    assert (rounded["discount_cents"], rounded["tax_cents"], rounded["total_cents"]) == (38, 29, 366)


def test_sale_input_validation(app, client):
    make_users(app)
    pids = make_catalogue(app)
    login(client, "staff@example.com", "StrongPass123!")

    assert client.post("/api/sales", json={"items": []}).get_json()["fields"]["items"]
    assert client.post("/api/sales", json={"items": [{"product_id": pids["ESP-03"], "quantity": 0}]}).status_code == 400
    assert client.post("/api/sales", json={"items": [{"product_id": pids["ESP-03"], "quantity": -2}]}).status_code == 400
    assert client.post("/api/sales", json={"items": [{"product_id": 9999, "quantity": 1}]}).status_code == 400
    inactive = client.post("/api/sales", json=sale_payload([pids["OLD-01"]]))
    assert inactive.status_code == 400
    assert "Retired Latte" in inactive.get_json()["fields"]["items"]
    bad_code = client.post("/api/sales", json=sale_payload([pids["ESP-03"]], "NOPE99"))
    assert bad_code.status_code == 400
    assert bad_code.get_json()["fields"]["discount_code"]
    inactive_code = client.post("/api/sales", json=sale_payload([pids["ESP-03"]], "OFF0"))
    assert inactive_code.status_code == 400
    bad_method = client.post("/api/sales", json={"items": [{"product_id": pids["ESP-03"], "quantity": 1}],
                                                 "payment_method": "crypto"})
    assert bad_method.status_code == 400
    assert bad_method.get_json()["fields"]["payment_method"]
    with app.app_context():
        assert Sale.query.count() == 0


def test_sale_persistence_and_receipt_endpoint(app, client):
    make_users(app)
    pids = make_catalogue(app)
    login(client, "staff@example.com", "StrongPass123!")
    created = client.post("/api/sales", json=sale_payload([pids["ESP-03"], pids["BAK-01"]], "MORNING10", "cash"))
    sale = created.get_json()["sale"]
    receipt = client.get(f"/api/sales/{sale['id']}").get_json()["sale"]
    assert receipt == sale
    assert receipt["cashier_name"] == "Staff"
    assert len(receipt["items"]) == 2
    assert sum(i["line_total_cents"] for i in receipt["items"]) == receipt["subtotal_cents"]
    listed = client.get("/api/sales").get_json()["items"]
    assert any(s["id"] == sale["id"] for s in listed)
    assert client.get("/api/sales/99999").status_code == 404
    with app.app_context():
        assert db.session.get(Sale, sale["id"]).receipt_no == sale["receipt_no"]


def test_void_workflow_and_permissions(app, client):
    make_users(app)
    pids = make_catalogue(app)
    login(client, "staff@example.com", "StrongPass123!")
    sale = client.post("/api/sales", json=sale_payload([pids["ESP-03"]])).get_json()["sale"]
    assert client.post(f"/api/sales/{sale['id']}/void").status_code == 403
    client.post("/api/auth/logout")
    login(client, "admin@example.com", "StrongPass123!")
    voided = client.post(f"/api/sales/{sale['id']}/void")
    assert voided.status_code == 200
    assert voided.get_json()["sale"]["status"] == "void"
    double = client.post(f"/api/sales/{sale['id']}/void")
    assert double.status_code == 409
    assert double.get_json()["error"] == "already_void"
    assert client.post("/api/sales/99999/void").status_code == 404
    day = utcnow().date().isoformat()
    closing = client.get(f"/api/closing?date={day}").get_json()
    assert closing["sales_count"] == 0
    assert closing["net_cents"] == 0
    assert closing["void_count"] == 1


def test_daily_closing_aggregation_and_date_filter(app, client):
    make_users(app)
    pids = make_catalogue(app)
    login(client, "staff@example.com", "StrongPass123!")
    today = utcnow().date()
    yesterday = today - timedelta(days=1)
    client.post("/api/sales", json={"items": [{"product_id": pids["ESP-03"], "quantity": 2},
                                              {"product_id": pids["BAK-01"], "quantity": 1}],
                                    "discount_code": "STAFF20", "payment_method": "card"})
    client.post("/api/sales", json={"items": [{"product_id": pids["FLT-01"], "quantity": 1}],
                                    "payment_method": "cash"})
    with app.app_context():
        cashier = db.session.query(User).filter_by(role="staff").one()
        old = create_sale(cashier, [{"product_id": pids["BAK-01"], "product_name": "Butter Croissant",
                                     "unit_price_cents": 425, "quantity": 2}],
                          None, "mobile", created_at=datetime.combine(yesterday, time(10, 0)))
        old.receipt_no = "R-LEGACY-0001"
        db.session.commit()

    report = client.get(f"/api/closing?date={today.isoformat()}").get_json()
    assert report["date"] == today.isoformat()
    assert report["sales_count"] == 2
    assert report["gross_cents"] == 1475 + 375
    assert report["discounts_cents"] == 295
    assert report["tax_cents"] == 100 + 32  # 1180*8.5%=100.3 -> 100; 375*8.5%=31.875 -> 32
    assert report["net_cents"] == 1280 + 407
    breakdown = {b["method"]: b for b in report["payment_breakdown"]}
    assert breakdown["card"] == {"method": "card", "count": 1, "total_cents": 1280}
    assert breakdown["cash"] == {"method": "cash", "count": 1, "total_cents": 407}
    assert breakdown["mobile"] == {"method": "mobile", "count": 0, "total_cents": 0}
    assert report["top_products"][0]["product_name"] == "Flat White"
    assert report["top_products"][0]["quantity"] == 2
    assert report["top_products"][0]["revenue_cents"] == 1050

    old_report = client.get(f"/api/closing?date={yesterday.isoformat()}").get_json()
    assert old_report["sales_count"] == 1
    assert old_report["net_cents"] == 922  # 850 + 72
    assert old_report["payment_breakdown"][2]["total_cents"] == 922

    today_sales = client.get(f"/api/sales?date={today.isoformat()}").get_json()["items"]
    assert len(today_sales) == 2
    assert len(client.get(f"/api/sales?date={yesterday.isoformat()}").get_json()["items"]) == 1
    assert len(client.get("/api/sales").get_json()["items"]) == 3


def test_csv_export_content(app, client):
    make_users(app)
    pids = make_catalogue(app)
    login(client, "staff@example.com", "StrongPass123!")
    sale = client.post("/api/sales", json=sale_payload([pids["ESP-03"]], "MORNING10", "cash")).get_json()["sale"]
    day = utcnow().date().isoformat()
    res = client.get(f"/api/closing/export.csv?date={day}")
    assert res.status_code == 200
    assert res.mimetype == "text/csv"
    assert f"counter-os-closing-{day}.csv" in res.headers["Content-Disposition"]
    rows = list(csv.DictReader(io.StringIO(res.get_data(as_text=True))))
    assert len(rows) == 1
    assert rows[0]["receipt_no"] == sale["receipt_no"]
    assert rows[0]["cashier"] == "Staff"
    assert rows[0]["payment_method"] == "cash"
    assert rows[0]["discount_code"] == "MORNING10"
    assert rows[0]["subtotal_cents"] == "525"
    assert rows[0]["discount_cents"] == "53"
    assert rows[0]["tax_cents"] == "40"  # 472 * 0.085 = 40.12
    assert rows[0]["total_cents"] == "512"
    assert rows[0]["item_count"] == "1"
    empty = client.get(f"/api/closing/export.csv?date={(utcnow().date() - timedelta(days=3)).isoformat()}")
    assert len(list(csv.DictReader(io.StringIO(empty.get_data(as_text=True))))) == 0


def test_api_error_envelope(client):
    make_users(client.application)
    login(client, "staff@example.com", "StrongPass123!")
    bad_json = client.post("/api/sales", data="not json", content_type="application/json")
    assert bad_json.status_code == 400
    assert bad_json.get_json()["error"] == "validation_error"
    missing = client.get("/api/does-not-exist")
    assert missing.status_code == 404
    assert missing.get_json()["error"] == "not_found"
    wrong_method = client.delete("/api/products")
    assert wrong_method.status_code == 405
    assert wrong_method.get_json()["error"] == "method_not_allowed"
    client.post("/api/auth/logout")
    login(client, "admin@example.com", "StrongPass123!")
    bad_date = client.get("/api/closing?date=not-a-date")
    assert bad_date.status_code == 400
    assert bad_date.get_json()["error"] == "validation_error"


def test_domain_seed_is_idempotent(app, client):
    from app.seed import ensure_users
    with app.app_context():
        ensure_users()
        first = __import__("app.domain_seed", fromlist=["seed_domain"]).seed_domain()
        second = __import__("app.domain_seed", fromlist=["seed_domain"]).seed_domain()
        assert first == 25
        assert second == 0
        assert Product.query.count() == 18
        assert DiscountCode.query.count() == 3
        assert Sale.query.count() == 4
        db.session.commit()
    public = client.get("/api/products").get_json()
    assert len(public["products"]) == 18
    assert len(public["categories"]) == 4
    login(client, "admin@minibuild.local", "AdminPass123!")
    today = utcnow().date().isoformat()
    yesterday = (utcnow().date() - timedelta(days=1)).isoformat()
    assert client.get(f"/api/closing?date={today}").get_json()["sales_count"] == 2
    assert client.get(f"/api/closing?date={yesterday}").get_json()["sales_count"] == 2
