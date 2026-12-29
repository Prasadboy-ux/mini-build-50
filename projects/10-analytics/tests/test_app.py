"""Backend test suite for Sable & Ember Analytics (Premium Edition)."""
import csv
import io
from datetime import date, timedelta

import pytest

from app import create_app
from app.config import TestConfig
from app.domain_seed import seed_domain
from app.extensions import db
from app.models import Product, Sale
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
    assert client.get("/health").get_json() == {"status": "ok", "app": "10-analytics"}
    home = client.get("/")
    assert home.status_code == 200
    assert b"Sable" in home.data
    assert b"/demo/index.html" in home.data
    assert client.get("/demo/index.html").status_code == 200
    assert client.get("/media/coffee-flatlay.jpg").status_code == 200


def test_csrf_protection_on_state_changing_requests():
    _BUCKETS.clear()
    application = create_app(TestConfig)
    application.config["WTF_CSRF_ENABLED"] = True
    with application.app_context():
        db.create_all()
    seed_all(application)
    c = application.test_client()
    token = c.get("/api/csrf").get_json()["csrf_token"]
    auth = c.post("/api/auth/login", json={"email": "staff@minibuild.local", "password": "StaffPass123!"},
                  headers={"X-CSRFToken": token})
    assert auth.status_code == 200
    fresh = auth.get_json()["csrf_token"]
    prod = c.get("/api/products").get_json()["items"][0]
    payload = {
        "sale_date": date.today().isoformat(), "hour": 10, "payment_method": "card",
        "lines": [{"product_id": prod["id"], "quantity": 1}],
    }
    assert c.post("/api/admin/sales", json=payload).status_code == 400
    ok = c.post("/api/admin/sales", json=payload, headers={"X-CSRFToken": fresh})
    assert ok.status_code == 201


def test_analytics_range_aggregations_comparison_and_csv(app, client):
    seed_all(app)
    today = date.today()
    week_ago = today - timedelta(days=6)
    res = client.get(f"/api/analytics?from={week_ago.isoformat()}&to={today.isoformat()}")
    assert res.status_code == 200
    data = res.get_json()
    assert data["days"] == 7
    assert len(data["daily_series"]) == 7
    assert len(data["hourly_traffic"]) == 24
    assert data["revenue_cents"] > 0
    assert data["orders"] > 0
    assert data["inventory"]["low_stock_count"] > 0
    assert "revenue_change_pct" in data["comparison"]

    # CSV export matches daily series sum
    csv_res = client.get(f"/api/analytics/export.csv?from={week_ago.isoformat()}&to={today.isoformat()}")
    assert csv_res.status_code == 200
    assert csv_res.mimetype == "text/csv"
    rows = list(csv.DictReader(io.StringIO(csv_res.get_data(as_text=True))))
    assert len(rows) == 7
    assert sum(int(r["revenue_cents"]) for r in rows) == data["revenue_cents"]

    bad_range = client.get("/api/analytics?from=2026-12-30&to=2026-12-01")
    assert bad_range.status_code == 400


def test_record_sale_updates_analytics_and_admin_product_soft_delete(app, client):
    seed_all(app)
    assert client.get("/api/admin/sales").status_code == 401
    login(client, "staff@minibuild.local", "StaffPass123!")
    today = date.today().isoformat()
    before = client.get(f"/api/analytics?from={today}&to={today}").get_json()["revenue_cents"]
    prod = client.get("/api/products").get_json()["items"][0]

    sale_res = client.post("/api/admin/sales", json={
        "sale_date": today, "hour": 11, "payment_method": "mobile",
        "lines": [{"product_id": prod["id"], "quantity": 2}],
    })
    assert sale_res.status_code == 201
    after = client.get(f"/api/analytics?from={today}&to={today}").get_json()["revenue_cents"]
    assert after - before == prod["price_cents"] * 2
    assert client.post("/api/admin/products", json={}).status_code == 403

    # Admin deletes unused product vs deactivates referenced product
    client.post("/api/auth/logout")
    login(client, "admin@minibuild.local", "AdminPass123!")
    created = client.post("/api/admin/products", json={
        "code": "TMP-01", "name": "Temp Test Blend", "category": "Retail", "price_cents": 1900,
    })
    assert created.status_code == 201
    tmp_id = created.get_json()["product"]["id"]
    deleted = client.delete(f"/api/admin/products/{tmp_id}").get_json()
    assert deleted["deactivated"] is False

    soft = client.delete(f"/api/admin/products/{prod['id']}").get_json()
    assert soft["deactivated"] is True
    with app.app_context():
        assert seed_domain() == 0
