"""Enterprise security, configuration, header and integrity tests."""
import pytest
from app import create_app
from app.config import Config, ProductionConfig, TestConfig, validate_production_config
from app.extensions import db
from app.models import User
from app.security import _BUCKETS, csv_safe


@pytest.fixture
def sec_app():
    _BUCKETS.clear()
    application = create_app(TestConfig)
    with application.app_context():
        db.create_all()
        yield application
        db.session.remove()
        db.drop_all()


@pytest.fixture
def sec_client(sec_app):
    return sec_app.test_client()


def test_security_headers_and_csp_present(sec_client):
    home = sec_client.get("/")
    assert home.status_code == 200
    assert home.headers["X-Content-Type-Options"] == "nosniff"
    assert home.headers["X-Frame-Options"] == "SAMEORIGIN"
    assert home.headers["Referrer-Policy"] == "strict-origin-when-cross-origin"
    csp = home.headers["Content-Security-Policy"]
    assert "script-src 'self'" in csp
    assert "object-src 'none'" in csp

    api_res = sec_client.get("/api/auth/session")
    assert api_res.status_code == 200
    assert "no-store" in api_res.headers["Cache-Control"]


def test_health_and_readiness_endpoints(sec_app, sec_client):
    slug = sec_app.config["APP_SLUG"]
    health = sec_client.get("/health")
    assert health.status_code == 200
    assert health.get_json() == {"status": "ok", "app": slug}

    ready = sec_client.get("/health/ready")
    assert ready.status_code == 200
    assert ready.get_json() == {"status": "ready", "app": slug, "database": "ok"}


def test_production_config_requires_strong_secret_and_no_debug(monkeypatch):
    with pytest.raises(RuntimeError):
        validate_production_config({"DEBUG": False, "SECRET_KEY": "change-me-too-short"})
    with pytest.raises(RuntimeError):
        validate_production_config({"DEBUG": True, "SECRET_KEY": "A" * 40})
    with pytest.raises(RuntimeError):
        validate_production_config({"DEBUG": False, "SECRET_KEY": "dev-only-01-cafe-brand-replace-in-production"})

    monkeypatch.setattr(ProductionConfig, "SECRET_KEY", "dev-only-weak-placeholder")
    with pytest.raises(RuntimeError):
        create_app(ProductionConfig)

    monkeypatch.setattr(ProductionConfig, "SECRET_KEY", "prod-secret-value-at-least-thirty-two-bytes-long!")
    prod_app = create_app(ProductionConfig)
    assert prod_app.config["DEBUG"] is False
    assert prod_app.config["SESSION_COOKIE_SECURE"] is True


def test_csrf_protection_rejects_missing_and_accepts_valid_token(tmp_path):
    class CsrfCheckConfig(Config):
        TESTING = True
        WTF_CSRF_ENABLED = True
        SQLALCHEMY_DATABASE_URI = f"sqlite:///{tmp_path / 'csrf.db'}"
        SECRET_KEY = "csrf-verification-key-at-least-32-chars!"
        SESSION_COOKIE_SECURE = False

    _BUCKETS.clear()
    app = create_app(CsrfCheckConfig)
    with app.app_context():
        db.create_all()

    client = app.test_client()
    blocked = client.post("/api/auth/login", json={"email": "nobody@example.com", "password": "Password123!"})
    assert blocked.status_code == 400
    assert blocked.get_json()["error"] == "bad_request"

    token = client.get("/api/csrf").get_json()["csrf_token"]
    allowed = client.post(
        "/api/auth/login",
        json={"email": "nobody@example.com", "password": "Password123!"},
        headers={"X-CSRFToken": token},
    )
    assert allowed.status_code == 401
    assert allowed.get_json()["error"] == "invalid_credentials"


def test_register_validation_rate_limit_and_logout(sec_app, sec_client):
    blank_pw = sec_client.post("/api/auth/register", json={
        "name": "Jane Doe", "email": "jane@example.com", "password": "        ",
    })
    assert blank_pw.status_code == 400
    assert "password" in blank_pw.get_json()["fields"]

    reg = sec_client.post("/api/auth/register", json={
        "name": "Jane Doe", "email": "jane@example.com", "password": "StrongPassword123!",
    })
    assert reg.status_code == 201
    user_payload = reg.get_json()["user"]
    assert "password" not in user_payload
    assert "password_hash" not in user_payload

    assert sec_client.get("/api/auth/me").status_code == 200
    assert sec_client.post("/api/auth/logout").status_code == 200
    assert sec_client.get("/api/auth/me").status_code == 401
    assert sec_client.get("/api/auth/session").get_json()["user"] is None

    for idx in range(9):
        sec_client.post("/api/auth/register", json={
            "name": f"User {idx}", "email": f"user{idx}@example.com", "password": "StrongPassword123!",
        })
    throttled = sec_client.post("/api/auth/register", json={
        "name": "Too Many", "email": "excess@example.com", "password": "StrongPassword123!",
    })
    assert throttled.status_code == 429
    assert throttled.get_json()["error"] == "rate_limited"


def test_unhandled_api_error_hides_traceback_and_rolls_back(sec_app, sec_client):
    @sec_app.get("/api/_test_boom")
    def _boom():
        db.session.add(User(name="Temp", email="rollback@example.com", role="customer"))
        raise RuntimeError("sensitive C:/private/path/secret.db failure")

    sec_app.config["PROPAGATE_EXCEPTIONS"] = False
    res = sec_client.get("/api/_test_boom")
    assert res.status_code == 500
    body = res.get_json()
    assert body["error"] == "internal_error"
    assert "Traceback" not in body["message"]
    assert "secret.db" not in body["message"]
    with sec_app.app_context():
        assert db.session.query(User).filter_by(email="rollback@example.com").first() is None


def test_csv_safe_neutralizes_spreadsheet_formulas():
    assert csv_safe("=CMD|' /C calc'!A0") == "'=CMD|' /C calc'!A0"
    assert csv_safe("+SUM(A1:A2)") == "'+SUM(A1:A2)"
    assert csv_safe("-1+1") == "'-1+1"
    assert csv_safe("@SUM(1,1)") == "'@SUM(1,1)"
    assert csv_safe("  =1+1") == "'  =1+1"
    assert csv_safe(42) == 42
    assert csv_safe("Espresso") == "Espresso"


def test_voucher_cannot_be_used_twice_atomically(sec_app, sec_client):
    from app.domain_models import LoyaltyError, Reward, Voucher, use_voucher

    with sec_app.app_context():
        u = User(name="Member", email="mem@example.com", role="customer")
        u.set_password("StrongPass123!")
        db.session.add(u)
        db.session.flush()
        from app.domain_models import ensure_account
        acc = ensure_account(u)
        reward = Reward(name="Tea", description="Hot tea", points_cost=50, stamps_cost=0)
        db.session.add(reward)
        db.session.flush()
        v = Voucher(code="KK-ATOMIC-1", account_id=acc.id, reward_id=reward.id, status="active")
        db.session.add(v)
        db.session.commit()

        used = use_voucher("KK-ATOMIC-1")
        assert used.status == "used"
        with pytest.raises(LoyaltyError) as exc:
            use_voucher("KK-ATOMIC-1")
        assert exc.value.status == 409


def test_loyalty_csv_exports_rbac_and_formula_safety(sec_app, sec_client):
    from app.domain_models import credit_account, ensure_account
    from app.seed import ensure_users

    with sec_app.app_context():
        ensure_users()
        cust = db.session.query(User).filter_by(role="customer").first()
        acc = ensure_account(cust)
        credit_account(acc, 50, 1, "=HYPERLINK(\"http://evil\")")
        db.session.commit()

    assert sec_client.get("/api/loyalty/export.csv").status_code == 401
    assert sec_client.get("/api/admin/members/export.csv").status_code == 401
    sec_client.post("/api/auth/login", json={"email": "customer@minibuild.local", "password": "CustomerPass123!"})
    own = sec_client.get("/api/loyalty/export.csv")
    assert own.status_code == 200
    assert "'=HYPERLINK" in own.data.decode("utf-8")
    assert sec_client.get("/api/admin/members/export.csv").status_code == 403
    sec_client.post("/api/auth/logout")
    sec_client.post("/api/auth/login", json={"email": "staff@minibuild.local", "password": "StaffPass123!"})
    assert sec_client.get("/api/admin/members/export.csv").status_code == 200
