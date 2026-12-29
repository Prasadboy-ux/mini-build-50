"""Backend test suite for The Marble Room (Premium Edition)."""
from datetime import date, timedelta

import pytest

from app import create_app
from app.config import TestConfig
from app.extensions import db
from app.models import Customer, DiningTable, Reservation, User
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


def setup_room(app, seed=False):
    """Create a small room; optionally seed the full demo data."""
    with app.app_context():
        ensure_users()
        if seed:
            from app.domain_seed import seed_domain
            seed_domain()
        else:
            db.session.add_all([
                DiningTable(number=1, seats=2, zone="Window Gallery", is_active=True),
                DiningTable(number=2, seats=4, zone="Window Gallery", is_active=True),
                DiningTable(number=3, seats=6, zone="The Salon", is_active=True),
                DiningTable(number=4, seats=8, zone="The Salon", is_active=False),
            ])
            db.session.commit()
        return {t.number: t.id for t in DiningTable.query.all()}


def booking_payload(table_id, day=None, start="18:30", party=2, email="guest@example.com", **extra):
    payload = {
        "guest_name": "Eleanor Vance",
        "email": email,
        "phone": "(503) 555-0112",
        "reservation_date": day or (date.today() + timedelta(days=1)).isoformat(),
        "start_time": start,
        "party_size": party,
        "table_id": table_id,
        "duration_min": 90,
    }
    payload.update(extra)
    return payload


def test_health_and_home(client):
    assert client.get("/health").get_json() == {"status": "ok", "app": "03-reservations"}
    home = client.get("/")
    assert home.status_code == 200
    assert b"The Marble Room" in home.data
    assert b"/demo/index.html" in home.data
    assert client.get("/demo/index.html").status_code == 200
    assert client.get("/media/brunch-table.jpg").status_code == 200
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


def test_inactive_account_cannot_login(app, client):
    make_users(app)
    with app.app_context():
        db.session.query(User).filter_by(email="customer@example.com").one().is_active = False
        db.session.commit()
    res = login(client, "customer@example.com", "StrongPass123!")
    assert res.status_code == 403
    assert res.get_json()["error"] == "account_disabled"


def test_csrf_protection_on_state_changing_requests(app, client):
    setup_room(app)
    app.config["WTF_CSRF_ENABLED"] = True
    token = client.get("/api/csrf").get_json()["csrf_token"]
    auth = client.post("/api/auth/login", json={"email": "admin@minibuild.local", "password": "AdminPass123!"},
                       headers={"X-CSRFToken": token})
    assert auth.status_code == 200
    fresh_token = auth.get_json()["csrf_token"]
    payload = booking_payload(1)
    assert client.post("/api/reservations", json=payload).status_code == 400
    assert client.post("/api/reservations", json=payload, headers={"X-CSRFToken": fresh_token}).status_code == 201


def test_role_authorization(app, client):
    setup_room(app)
    assert client.get("/api/admin/reservations").status_code == 401
    assert client.post("/api/admin/tables", json={"number": 9, "seats": 2, "zone": "The Salon"}).status_code == 401
    login(client, "customer@minibuild.local", "CustomerPass123!")
    assert client.get("/api/admin/reservations").status_code == 403
    assert client.patch("/api/admin/reservations/1", json={"status": "seated"}).status_code == 403
    assert client.get("/api/admin/tables").status_code == 403
    client.post("/api/auth/logout")

    login(client, "staff@minibuild.local", "StaffPass123!")
    assert client.get("/api/admin/reservations").status_code == 200
    assert client.get("/api/admin/tables").status_code == 200
    assert client.get("/api/admin/customers").status_code == 200
    assert client.post("/api/admin/tables", json={"number": 9, "seats": 2, "zone": "The Salon"}).status_code == 403
    assert client.post("/api/admin/customers", json={"name": "New Guest", "email": "new@example.com"}).status_code == 403
    client.post("/api/auth/logout")

    login(client, "admin@minibuild.local", "AdminPass123!")
    assert client.post("/api/admin/tables", json={"number": 9, "seats": 2, "zone": "The Salon"}).status_code == 201


def test_availability_reports_zones_capacity_and_bookings(app, client, monkeypatch):
    monkeypatch.setattr("app.routes._now_hhmm", lambda: "12:00")
    tables = setup_room(app, seed=True)
    day = date.today().isoformat()
    res = client.get(f"/api/availability?date={day}&time=18:00&party=2")
    assert res.status_code == 200
    data = res.get_json()
    assert data["service"]["open"] == "17:00"
    assert data["service"]["last_seating"] == "21:00"
    assert set(data["zones"]) == {"Window Gallery", "The Salon"}
    assert len(data["tables"]) == 8
    assert len(data["available_tables"]) > 0
    # Table 3 (4 seats) has the 18:00 confirmed booking on today
    booked = next(t for t in data["tables"] if t["id"] == tables[3])
    assert booked["available"] is False
    assert booked["booking"]["code"] == "MBR-1001"
    assert any(b["code"] == "MBR-1001" for b in data["bookings"])
    assert any(b["code"] == "MBR-1003" and b["status"] == "cancelled" for b in data["bookings"])

    small = client.get(f"/api/availability?date={day}&time=18:00&party=6")
    assert small.status_code == 200
    assert all(t["seats"] >= 6 or not t["available"] for t in small.get_json()["available_tables"])

    bad = client.get("/api/availability?time=23:00&party=2")
    assert bad.status_code == 400
    assert "time" in bad.get_json()["fields"]
    assert "party" in client.get("/api/availability?party=9").get_json()["fields"]


def test_booking_creation_persists_and_reuses_customer(app, client):
    tables = setup_room(app)
    payload = booking_payload(tables[2], notes="Window preferred")
    res = client.post("/api/reservations", json=payload)
    assert res.status_code == 201
    created = res.get_json()["reservation"]
    assert created["code"] == "MBR-1001"
    assert created["status"] == "confirmed"
    assert created["table_number"] == 2
    assert created["end_time"] == "20:00"
    with app.app_context():
        assert db.session.query(Customer).count() == 1
        assert db.session.get(Reservation, created["id"]).notes == "Window preferred"

    second = client.post("/api/reservations", json=booking_payload(tables[3], start="20:00", email="GUEST@EXAMPLE.COM"))
    assert second.status_code == 201
    assert second.get_json()["reservation"]["code"] == "MBR-1002"
    with app.app_context():
        assert db.session.query(Customer).count() == 1
        assert db.session.query(Reservation).count() == 2


def test_overlap_conflict_prevention_same_table_and_duration(app, client):
    tables = setup_room(app)
    first = client.post("/api/reservations", json=booking_payload(tables[2], start="18:00", duration_min=120))
    assert first.status_code == 201
    # Exact same window, and partial overlaps in both directions
    for start, duration in (("18:00", 90), ("18:30", 90), ("19:00", 60)):
        conflict = client.post("/api/reservations", json=booking_payload(tables[2], start=start, duration_min=duration))
        assert conflict.status_code == 409
        assert conflict.get_json()["error"] == "booking_conflict"
        assert "Table 02" in conflict.get_json()["message"]
    # Adjacent sitting after 20:00 is fine
    adjacent = client.post("/api/reservations", json=booking_payload(tables[2], start="20:00", duration_min=60))
    assert adjacent.status_code == 201
    # Cancelled bookings do not block the table
    cancelled = client.post("/api/reservations", json=booking_payload(tables[1], start="18:30"))
    code = cancelled.get_json()["reservation"]["code"]
    assert client.post(f"/api/reservations/{code}/cancel", json={"email": "guest@example.com"}).status_code == 200
    assert client.post("/api/reservations", json=booking_payload(tables[1], start="18:30")).status_code == 201


def test_capacity_and_table_validation(app, client):
    tables = setup_room(app)
    too_small = client.post("/api/reservations", json=booking_payload(tables[1], party=6))
    assert too_small.status_code == 400
    assert "table_id" in too_small.get_json()["fields"]
    inactive = client.post("/api/reservations", json=booking_payload(tables[4], party=2))
    assert inactive.status_code == 400
    assert "table_id" in inactive.get_json()["fields"]
    unknown = client.post("/api/reservations", json=booking_payload(9999))
    assert unknown.status_code == 400
    invalid = client.post("/api/reservations", json=booking_payload(tables[1], party=9, email="bad"))
    assert invalid.status_code == 400
    assert set(invalid.get_json()["fields"]) >= {"party_size", "email"}
    bad_window = client.post("/api/reservations", json=booking_payload(tables[1], start="22:00"))
    assert bad_window.status_code == 400
    assert "start_time" in bad_window.get_json()["fields"]


def test_past_date_past_time_and_service_hours_validation(app, client, monkeypatch):
    tables = setup_room(app)
    monkeypatch.setattr("app.routes._today", lambda: "2026-06-15")
    monkeypatch.setattr("app.routes._now_hhmm", lambda: "19:00")
    past_date = client.post("/api/reservations", json=booking_payload(tables[1], day="2026-06-14", start="19:30"))
    assert past_date.status_code == 400
    assert "reservation_date" in past_date.get_json()["fields"]
    past_time = client.post("/api/reservations", json=booking_payload(tables[1], day="2026-06-15", start="18:30"))
    assert past_time.status_code == 400
    assert "start_time" in past_time.get_json()["fields"]
    too_early = client.post("/api/reservations", json=booking_payload(tables[1], day="2026-06-16", start="16:30"))
    assert too_early.status_code == 400
    assert "start_time" in too_early.get_json()["fields"]
    assert client.get("/api/availability?date=2026-06-14").status_code == 400
    avail = client.get("/api/availability?date=2026-06-15&time=18:30").get_json()
    assert "18:30" in avail["service"]["past_slots"]
    assert all(not t["available"] for t in avail["tables"])


def test_lookup_and_cancellation_verify_email(app, client):
    tables = setup_room(app)
    res = client.post("/api/reservations", json=booking_payload(tables[1], email="eleanor@example.com"))
    code = res.get_json()["reservation"]["code"]
    assert client.get(f"/api/reservations/lookup?code={code}&email=wrong@example.com").status_code == 404
    assert client.get("/api/reservations/lookup?code=MBR-9999&email=eleanor@example.com").status_code == 404
    assert client.get("/api/reservations/lookup").status_code == 400

    found = client.get(f"/api/reservations/lookup?code={code.lower()}&email=ELEANOR@EXAMPLE.COM")
    assert found.status_code == 200
    assert found.get_json()["table"]["number"] == 1
    assert found.get_json()["reservation"]["status"] == "confirmed"

    assert client.post(f"/api/reservations/{code}/cancel", json={"email": "wrong@example.com"}).status_code == 404
    cancelled = client.post(f"/api/reservations/{code}/cancel", json={"email": "eleanor@example.com"})
    assert cancelled.status_code == 200
    assert cancelled.get_json()["reservation"]["status"] == "cancelled"
    assert client.post(f"/api/reservations/{code}/cancel", json={"email": "eleanor@example.com"}).status_code == 409
    with app.app_context():
        assert db.session.query(Reservation).filter_by(code=code).one().status == "cancelled"


def test_admin_status_update_and_conflict_recheck(app, client):
    tables = setup_room(app)
    day = (date.today() + timedelta(days=1)).isoformat()
    first = client.post("/api/reservations", json=booking_payload(tables[1], day=day, start="18:00")).get_json()["reservation"]
    login(client, "staff@minibuild.local", "StaffPass123!")
    assert client.patch(f"/api/admin/reservations/{first['id']}", json={"status": "unknown"}).status_code == 400
    assert client.patch("/api/admin/reservations/9999", json={"status": "seated"}).status_code == 404
    assert client.patch(f"/api/admin/reservations/{first['id']}", json={"status": "seated"}).get_json()["reservation"]["status"] == "seated"
    assert client.patch(f"/api/admin/reservations/{first['id']}", json={"status": "cancelled"}).status_code == 200
    # The cancelled window is free; a new overlapping booking can be made
    second = client.post("/api/reservations", json=booking_payload(tables[1], day=day, start="18:30")).get_json()["reservation"]
    # Reactivating the cancelled reservation must fail the conflict re-check
    reactivate = client.patch(f"/api/admin/reservations/{first['id']}", json={"status": "confirmed"})
    assert reactivate.status_code == 409
    assert reactivate.get_json()["error"] == "booking_conflict"
    assert first["code"] in reactivate.get_json()["message"] or second["code"] in reactivate.get_json()["message"]
    assert client.patch(f"/api/admin/reservations/{second['id']}", json={"status": "completed"}).status_code == 200
    listed = client.get(f"/api/admin/reservations?date={day}").get_json()["items"]
    assert len(listed) == 2


def test_admin_tables_crud(app, client):
    setup_room(app)
    login(client, "admin@minibuild.local", "AdminPass123!")
    created = client.post("/api/admin/tables", json={"number": 9, "seats": 6, "zone": "The Salon"})
    assert created.status_code == 201
    tid = created.get_json()["table"]["id"]
    assert client.post("/api/admin/tables", json={"number": 9, "seats": 4, "zone": "The Salon"}).status_code == 409
    updated = client.patch(f"/api/admin/tables/{tid}", json={"seats": 8, "is_active": False})
    assert updated.status_code == 200
    assert updated.get_json()["table"]["seats"] == 8
    assert updated.get_json()["table"]["is_active"] is False
    assert client.patch(f"/api/admin/tables/{tid}", json={"zone": "Nowhere"}).status_code == 400
    assert client.delete(f"/api/admin/tables/{tid}").status_code == 200
    assert client.delete(f"/api/admin/tables/{tid}").status_code == 404


def test_admin_customers_crud(app, client):
    setup_room(app)
    login(client, "admin@minibuild.local", "AdminPass123!")
    created = client.post("/api/admin/customers", json={"name": "Priya Shah", "email": "priya@example.com", "phone": "5035550183"})
    assert created.status_code == 201
    cid = created.get_json()["customer"]["id"]
    assert client.post("/api/admin/customers", json={"name": "Dup", "email": "priya@example.com"}).status_code == 409
    updated = client.patch(f"/api/admin/customers/{cid}", json={"notes": "Vegetarian"})
    assert updated.status_code == 200
    assert updated.get_json()["customer"]["notes"] == "Vegetarian"
    assert client.patch(f"/api/admin/customers/{cid}", json={"email": "not-an-email"}).status_code == 400
    assert client.delete(f"/api/admin/customers/{cid}").status_code == 200
    assert client.delete(f"/api/admin/customers/{cid}").status_code == 404


def test_seed_domain_is_idempotent(app, client):
    from app.domain_seed import seed_domain
    with app.app_context():
        ensure_users()
        assert seed_domain() == 15
        assert seed_domain() == 0
        assert DiningTable.query.count() == 8
        assert Customer.query.count() == 3
        assert Reservation.query.count() == 4
    assert client.get("/api/admin/reservations").status_code == 401
    login(client, "staff@minibuild.local", "StaffPass123!")
    assert len(client.get("/api/admin/reservations").get_json()["items"]) == 4


def test_api_error_envelope(client):
    bad_json = client.post("/api/reservations", data="not json", content_type="application/json")
    assert bad_json.status_code == 400
    assert bad_json.get_json()["error"] == "validation_error"
    missing = client.get("/api/does-not-exist")
    assert missing.status_code == 404
    assert missing.get_json()["error"] == "not_found"
    wrong_method = client.delete("/api/availability")
    assert wrong_method.status_code == 405
    assert wrong_method.get_json()["error"] == "method_not_allowed"
