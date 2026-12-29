"""Backend test suite for Aurelia Coffee House (Premium Edition)."""
import io
import pytest

from app import create_app
from app.config import TestConfig
from app.extensions import db
from app.models import GalleryItem, Inquiry, MenuHighlight, PageSection, User
from app.security import _BUCKETS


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
            u = User(name=role.title(), email=f"{role}@example.com", role=role)
            u.set_password("StrongPass123!")
            db.session.add(u)
            users[role] = u
        db.session.commit()
        return {k: v.id for k, v in users.items()}


def test_health_and_home(client):
    assert client.get("/health").get_json() == {"status": "ok", "app": "01-cafe-brand"}
    home = client.get("/")
    assert home.status_code == 200
    assert b"Aurelia Coffee House" in home.data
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
    payload = {"title": "No token", "caption": "Should fail", "image": "pastry.jpg"}
    assert c.post("/api/admin/gallery", json=payload).status_code == 400
    assert c.post("/api/admin/gallery", json=payload, headers={"X-CSRFToken": fresh_token}).status_code == 201


def test_role_authorization(app, client):
    make_users(app)
    assert client.get("/api/admin/content").status_code == 401
    assert client.post("/api/admin/sections", json={"key": "chapter-x", "eyebrow": "Eyebrow", "title": "Title", "body": "Body text long enough"}).status_code == 401
    login(client, "customer@example.com", "StrongPass123!")
    assert client.get("/api/admin/content").status_code == 403
    assert client.get("/api/admin/inquiries").status_code == 403
    client.post("/api/auth/logout")
    login(client, "staff@example.com", "StrongPass123!")
    assert client.get("/api/admin/inquiries").status_code == 200
    assert client.post("/api/admin/sections", json={"key": "chapter-x", "eyebrow": "Eyebrow", "title": "Title", "body": "Body text long enough"}).status_code == 403
    client.post("/api/auth/logout")
    login(client, "admin@example.com", "StrongPass123!")
    assert client.post("/api/admin/sections", json={"key": "chapter-x", "eyebrow": "Eyebrow", "title": "Title", "body": "Body text long enough"}).status_code == 201


def test_public_inquiry_validation_and_admin_triage(app, client):
    make_users(app)
    bad = client.post("/api/inquiries", json={"name": "A", "email": "not-an-email", "message": "short"})
    assert bad.status_code == 400
    assert set(bad.get_json()["fields"]) >= {"name", "email", "message"}
    good = client.post("/api/inquiries", json={"name": "Jordan Ellis", "email": "j@example.com", "topic": "Private morning", "message": "Could we book twelve guests?"})
    assert good.status_code == 201
    inquiry_id = good.get_json()["inquiry"]["id"]
    with app.app_context():
        assert db.session.get(Inquiry, inquiry_id).status == "new"
    login(client, "staff@example.com", "StrongPass123!")
    listed = client.get("/api/admin/inquiries").get_json()["items"]
    assert any(i["id"] == inquiry_id for i in listed)
    updated = client.patch(f"/api/admin/inquiries/{inquiry_id}", json={"status": "contacted"})
    assert updated.status_code == 200
    assert updated.get_json()["inquiry"]["status"] == "contacted"
    invalid = client.patch(f"/api/admin/inquiries/{inquiry_id}", json={"status": "unknown"})
    assert invalid.status_code == 400
    assert client.patch("/api/admin/inquiries/9999", json={"status": "contacted"}).status_code == 404


def test_cms_crud_and_public_persistence(app, client):
    make_users(app)
    login(client, "admin@example.com", "StrongPass123!")
    section = client.post("/api/admin/sections", json={"key": "craft", "eyebrow": "CRAFT", "title": "Our roast", "body": "Twelve kilo lots every week.", "image": "pour-over.jpg", "sort_order": 1}).get_json()["section"]
    assert client.get("/api/content").get_json()["sections"][0]["key"] == "craft"
    assert client.post("/api/admin/sections", json={"key": "craft", "eyebrow": "CRAFT", "title": "Duplicate", "body": "Twelve kilo lots every week."}).status_code == 409
    assert client.put(f"/api/admin/sections/{section['id']}", json={"key": "craft", "eyebrow": "CRAFT", "title": "Updated", "body": "Twelve kilo lots every week.", "image": "not-real.jpg"}).status_code == 400
    assert client.put(f"/api/admin/sections/{section['id']}", json={"key": "craft", "eyebrow": "CRAFT", "title": "Updated", "body": "Twelve kilo lots every week.", "is_published": False}).status_code == 200
    assert client.get("/api/content").get_json()["sections"] == []
    assert client.delete(f"/api/admin/sections/{section['id']}").status_code == 200
    assert client.delete(f"/api/admin/sections/{section['id']}").status_code == 404

    highlight = client.post("/api/admin/highlights", json={"name": "Flat White", "category": "Bar", "description": "Double ristretto.", "price_cents": 550}).get_json()["highlight"]
    assert client.get("/api/content").get_json()["highlights"][0]["price_cents"] == 550
    assert client.delete(f"/api/admin/highlights/{highlight['id']}").status_code == 200

    gallery = client.post("/api/admin/gallery", json={"title": "Bar", "caption": "Morning pull", "image": "espresso-bar.jpg"}).get_json()["gallery_item"]
    assert client.post("/api/admin/gallery", json={"title": "Bad", "caption": "Invalid image", "image": "../../etc/passwd"}).status_code == 400
    with app.app_context():
        assert db.session.get(GalleryItem, gallery["id"]).image == "espresso-bar.jpg"
        assert db.session.query(MenuHighlight).count() == 0
        assert db.session.query(PageSection).count() == 0
    assert client.delete(f"/api/admin/gallery/{gallery['id']}").status_code == 200


def test_api_error_envelope(client):
    bad_json = client.post("/api/inquiries", data="not json", content_type="application/json")
    assert bad_json.status_code == 400
    assert bad_json.get_json()["error"] == "validation_error"
    missing = client.get("/api/does-not-exist")
    assert missing.status_code == 404
    assert missing.get_json()["error"] == "not_found"
    wrong_method = client.delete("/api/content")
    assert wrong_method.status_code == 405
    assert wrong_method.get_json()["error"] == "method_not_allowed"
