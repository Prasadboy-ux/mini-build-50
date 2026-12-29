"""Backend test suite for Grand Table Catering (Premium Edition)."""
from datetime import date, timedelta

import pytest

from app import create_app
from app.config import TestConfig
from app.domain_seed import seed_domain
from app.extensions import db
from app.models import AddOn, Customer, Package, Quote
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
    assert client.get("/health").get_json() == {"status": "ok", "app": "09-catering"}
    home = client.get("/")
    assert home.status_code == 200
    assert b"Grand Table" in home.data
    assert b"/demo/index.html" in home.data
    assert client.get("/demo/index.html").status_code == 200
    assert client.get("/media/catering.jpg").status_code == 200


def test_csrf_protection_on_state_changing_requests():
    _BUCKETS.clear()
    application = create_app(TestConfig)
    application.config["WTF_CSRF_ENABLED"] = True
    with application.app_context():
        db.create_all()
    seed_all(application)
    c = application.test_client()
    token = c.get("/api/csrf").get_json()["csrf_token"]
    future = (date.today() + timedelta(days=10)).isoformat()
    payload = {
        "package_code": "morning-meeting", "guests": 30, "event_date": future,
        "addon_codes": ["oat-milk"],
        "customer": {"name": "Taylor Reid", "email": "taylor@example.com"},
    }
    assert c.post("/api/quotes", json=payload).status_code == 400
    ok = c.post("/api/quotes", json=payload, headers={"X-CSRFToken": token})
    assert ok.status_code == 201


def test_quote_calculation_persistence_and_stage_workflow(app, client):
    seed_all(app)
    cat = client.get("/api/catalogue").get_json()
    assert len(cat["packages"]) == 4
    future = (date.today() + timedelta(days=20)).isoformat()
    # morning-meeting: 1400/guest, setup 3500; oat-milk 200 per_guest -> 20*(1400+200) + 3500 = 35500
    calc = client.post("/api/quotes/calculate", json={
        "package_code": "morning-meeting", "guests": 20, "event_date": future, "addon_codes": ["oat-milk"],
    })
    assert calc.status_code == 200
    assert calc.get_json()["total_cents"] == 35500

    created = client.post("/api/quotes", json={
        "package_code": "morning-meeting", "guests": 20, "event_date": future,
        "addon_codes": ["oat-milk"],
        "customer": {"name": "Jordan Lee", "email": "JORDAN@example.com", "company": "Craft Studio"},
        "notes": "Quiet morning setup.",
    })
    assert created.status_code == 201
    quote = created.get_json()["quote"]
    assert quote["total_cents"] == 35500
    assert quote["stage"] == "enquiry"

    tracked = client.get(f"/api/quotes/{quote['code']}")
    assert tracked.status_code == 200

    # Staff can advance stage enquiry -> quoted, cannot skip to completed
    assert client.get("/api/admin/quotes").status_code == 401
    login(client, "staff@minibuild.local", "StaffPass123!")
    bad_jump = client.patch(f"/api/admin/quotes/{quote['id']}/stage", json={"to_stage": "completed"})
    assert bad_jump.status_code == 400
    quoted = client.patch(f"/api/admin/quotes/{quote['id']}/stage", json={"to_stage": "quoted", "note": "Sent PDF"})
    assert quoted.status_code == 200
    assert quoted.get_json()["quote"]["stage"] == "quoted"
    assert client.post("/api/admin/packages", json={}).status_code == 403


def test_admin_packages_addons_and_seed_idempotency(app, client):
    seed_all(app)
    with app.app_context():
        assert seed_domain() == 0
    login(client, "admin@minibuild.local", "AdminPass123!")
    pkg = client.post("/api/admin/packages", json={
        "code": "twilight-espresso", "name": "Twilight Espresso",
        "per_guest_cents": 2100, "setup_cents": 5000, "min_guests": 15, "max_guests": 120,
    })
    assert pkg.status_code == 201
    pid = pkg.get_json()["package"]["id"]
    assert client.delete(f"/api/admin/packages/{pid}").status_code == 200

    # Seeded morning-meeting is referenced by seeded quotes
    used = next(p for p in client.get("/api/admin/packages").get_json()["items"] if p["code"] == "morning-meeting")
    assert client.delete(f"/api/admin/packages/{used['id']}").status_code == 409
