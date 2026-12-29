"""Backend test suite for Atelier Pour (Premium Edition)."""
from datetime import date, timedelta

import pytest

from app import create_app
from app.config import TestConfig
from app.domain_seed import seed_domain
from app.extensions import db
from app.models import Event, Registration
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
    assert client.get("/health").get_json() == {"status": "ok", "app": "08-events"}
    home = client.get("/")
    assert home.status_code == 200
    assert b"Atelier Pour" in home.data
    assert b"/demo/index.html" in home.data
    assert client.get("/demo/index.html").status_code == 200
    assert client.get("/media/workshop.jpg").status_code == 200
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
    ev = c.get("/api/events").get_json()["events"][0]
    payload = {"event_id": ev["id"], "name": "Guest One", "email": "guest1@example.com", "seats": 1}
    assert c.post("/api/registrations", json=payload).status_code == 400
    ok = c.post("/api/registrations", json=payload, headers={"X-CSRFToken": token})
    assert ok.status_code == 201


def test_registration_capacity_guard_lookup_and_cancellation(app, client):
    seed_all(app)
    events = client.get("/api/events").get_json()["events"]
    assert len(events) == 6
    ap102 = next(e for e in events if e["code"] == "AP-102")
    # AP-102 capacity 8, seeded with 4 confirmed seats -> 4 remaining
    assert ap102["remaining_seats"] == 4

    too_many = client.post("/api/registrations", json={
        "event_id": ap102["id"], "name": "Group", "email": "g@example.com", "seats": 5,
    })
    assert too_many.status_code == 400

    res = client.post("/api/registrations", json={
        "event_id": ap102["id"], "name": "Alex Doe", "email": "ALEX@example.com", "seats": 4,
    })
    assert res.status_code == 201
    code = res.get_json()["registration"]["code"]
    assert res.get_json()["event"]["remaining_seats"] == 0

    full = client.post("/api/registrations", json={
        "event_id": ap102["id"], "name": "Late Guest", "email": "late@example.com", "seats": 1,
    })
    assert full.status_code == 409
    assert full.get_json()["error"] == "capacity_exceeded"

    lookup = client.get(f"/api/registrations/{code}?email=alex@example.com")
    assert lookup.status_code == 200
    assert client.get(f"/api/registrations/{code}?email=wrong@example.com").status_code == 404

    cancelled = client.post(f"/api/registrations/{code}/cancel", json={"email": "alex@example.com"})
    assert cancelled.status_code == 200
    assert cancelled.get_json()["event"]["remaining_seats"] == 4
    assert client.post(f"/api/registrations/{code}/cancel", json={"email": "alex@example.com"}).status_code == 409


def test_staff_attendance_and_admin_event_crud(app, client):
    seed_all(app)
    assert client.get("/api/admin/events").status_code == 401
    login(client, "staff@minibuild.local", "StaffPass123!")
    assert client.get("/api/admin/events").status_code == 200
    regs = client.get("/api/admin/registrations").get_json()["registrations"]
    confirmed = next(r for r in regs if r["status"] == "confirmed")
    cancelled = next(r for r in regs if r["status"] == "cancelled")

    checked = client.patch(f"/api/admin/registrations/{confirmed['id']}/attendance", json={"attended": True})
    assert checked.status_code == 200
    assert checked.get_json()["registration"]["attended"] is True
    assert client.patch(f"/api/admin/registrations/{cancelled['id']}/attendance", json={"attended": True}).status_code == 409
    assert client.post("/api/admin/events", json={}).status_code == 403

    client.post("/api/auth/logout")
    login(client, "admin@minibuild.local", "AdminPass123!")
    ap101 = next(e for e in client.get("/api/admin/events").get_json()["events"] if e["code"] == "AP-101")
    # AP-101 has 5 seats taken -> cannot shrink capacity below 5 or delete
    shrink = client.put(f"/api/admin/events/{ap101['id']}", json={
        "code": ap101["code"], "title": ap101["title"], "category": ap101["category"],
        "description": ap101["description"], "event_date": ap101["event_date"],
        "start_time": ap101["start_time"], "duration_min": ap101["duration_min"],
        "capacity": 2, "price_cents": ap101["price_cents"], "image": ap101["image"],
    })
    assert shrink.status_code == 409
    assert client.delete(f"/api/admin/events/{ap101['id']}").status_code == 409

    future = (date.today() + timedelta(days=30)).isoformat()
    created = client.post("/api/admin/events", json={
        "code": "AP-999", "title": "Sensory Lab", "category": "Tasting",
        "description": "Blind triangulation tasting session.", "event_date": future,
        "start_time": "17:30", "duration_min": 90, "capacity": 12,
        "price_cents": 4500, "image": "workshop.jpg",
    })
    assert created.status_code == 201
    eid = created.get_json()["event"]["id"]
    assert client.delete(f"/api/admin/events/{eid}").status_code == 200
    with app.app_context():
        assert seed_domain() == 0
