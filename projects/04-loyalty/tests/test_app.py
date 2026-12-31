"""Backend test suite for Kin & Kettle (Premium Edition)."""
import pytest
from app import create_app
from app.config import TestConfig
from app.domain_models import (
    LoyaltyAccount,
    PointsEntry,
    Reward,
    Voucher,
    tier_for_points,
)
from app.domain_seed import seed_domain
from app.extensions import db
from app.models import User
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
            u = User(name=role.title(), email=f"{role}@example.com", role=role)
            u.set_password("StrongPass123!")
            db.session.add(u)
            users[role] = u
        db.session.commit()
        return {k: v.id for k, v in users.items()}


def create_reward(client, name="Morning Pastry", points_cost=180, stamps_cost=0, **extra):
    payload = {"name": name, "description": "Warm from the oven each morning.",
               "points_cost": points_cost, "stamps_cost": stamps_cost, **extra}
    res = client.post("/api/admin/rewards", json=payload)
    assert res.status_code == 201, res.get_json()
    return res.get_json()["reward"]


def test_health_home_demo_and_media(client):
    assert client.get("/health").get_json() == {"status": "ok", "app": "04-loyalty"}
    home = client.get("/")
    assert home.status_code == 200
    assert b"Kin &amp; Kettle" in home.data or b"Kin & Kettle" in home.data
    assert client.get("/demo/index.html").status_code == 200
    assert client.get("/media/coffee-cup.jpg").status_code == 200
    assert client.get("/media/../../app.py").status_code == 404


def test_registration_creates_loyalty_account(app, client):
    res = client.post("/api/auth/register", json={"name": "Jo Baker", "email": "JO@Example.com",
                                                  "password": "StrongPass123!"})
    assert res.status_code == 201
    assert res.get_json()["user"]["role"] == "customer"
    assert res.get_json()["csrf_token"]
    me = client.get("/api/loyalty/me")
    assert me.status_code == 200
    account = me.get_json()["account"]
    assert account["points_balance"] == 0
    assert account["stamps"] == 0
    assert account["tier"] == "Neighbour"
    assert account["member_code"].startswith("KK-")
    assert me.get_json()["ledger"] == []
    with app.app_context():
        user = db.session.query(User).filter_by(email="jo@example.com").one()
        assert user.check_password("StrongPass123!")
        assert user.password_hash != "StrongPass123!"
        assert LoyaltyAccount.query.filter_by(user_id=user.id).one().member_code == account["member_code"]


def test_duplicate_email_rejected(client):
    make_users(client.application)
    res = client.post("/api/auth/register", json={"name": "Jo", "email": "admin@example.com",
                                                  "password": "StrongPass123!"})
    assert res.status_code == 409
    assert res.get_json()["error"] == "email_taken"


def test_login_rate_limit_and_generic_error(client):
    make_users(client.application)
    for _ in range(5):
        res = login(client, "admin@example.com", "wrong-password")
        assert res.status_code == 401
        assert res.get_json()["error"] == "invalid_credentials"
    limited = login(client, "admin@example.com", "StrongPass123!")
    assert limited.status_code == 429
    assert limited.get_json()["error"] == "rate_limited"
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
    payload = {"email": "admin@example.com", "points": 10, "stamps": 0, "reason": "Counter visit"}
    assert c.post("/api/loyalty/earn", json=payload).status_code == 400
    assert c.post("/api/loyalty/earn", json=payload, headers={"X-CSRFToken": fresh_token}).status_code == 201
    reward_payload = {"name": "House Coffee", "description": "Fresh house blend.", "points_cost": 50}
    assert c.post("/api/admin/rewards", json=reward_payload).status_code == 400
    assert c.post("/api/admin/rewards", json=reward_payload,
                  headers={"X-CSRFToken": fresh_token}).status_code == 201


def test_role_authorization(app, client):
    make_users(app)
    assert client.get("/api/loyalty/me").status_code == 401
    assert client.get("/api/rewards").status_code == 200
    earn = {"email": "customer@example.com", "points": 10, "reason": "Counter visit"}
    assert client.post("/api/loyalty/earn", json=earn).status_code == 401
    assert client.get("/api/admin/members").status_code == 401
    assert client.post("/api/admin/rewards", json={"name": "X"}).status_code == 401

    login(client, "customer@example.com", "StrongPass123!")
    assert client.get("/api/loyalty/me").status_code == 200
    assert client.post("/api/loyalty/earn", json=earn).status_code == 403
    assert client.get("/api/admin/members").status_code == 403
    assert client.get("/api/admin/vouchers").status_code == 403
    assert client.get("/api/admin/rewards").status_code == 403

    client.post("/api/auth/logout")
    login(client, "staff@example.com", "StrongPass123!")
    assert client.post("/api/loyalty/earn", json=earn).status_code == 201
    assert client.get("/api/admin/members").status_code == 200
    assert client.get("/api/admin/vouchers").status_code == 200
    assert client.get("/api/admin/rewards").status_code == 403

    client.post("/api/auth/logout")
    login(client, "admin@example.com", "StrongPass123!")
    assert client.get("/api/admin/rewards").status_code == 200
    assert create_reward(client, "House Coffee", 50)["name"] == "House Coffee"


def test_earn_points_and_stamps_writes_ledger(app, client):
    ids = make_users(app)
    login(client, "staff@example.com", "StrongPass123!")
    bad = client.post("/api/loyalty/earn", json={"points": 20, "reason": "No member"})
    assert bad.status_code == 400
    assert "email" in bad.get_json()["fields"]
    assert client.post("/api/loyalty/earn", json={"user_id": 9999, "points": 20,
                                                   "reason": "Missing member"}).status_code == 404
    assert client.post("/api/loyalty/earn", json={"email": "customer@example.com",
                                                   "reason": "No credit"}).status_code == 400

    res = client.post("/api/loyalty/earn", json={"user_id": ids["customer"], "points": 75,
                                                  "stamps": 3, "reason": "Tuesday visit"})
    assert res.status_code == 201
    assert res.get_json()["account"]["points_balance"] == 75
    assert res.get_json()["account"]["stamps"] == 3

    client.post("/api/auth/logout")
    login(client, "customer@example.com", "StrongPass123!")
    me = client.get("/api/loyalty/me").get_json()
    assert me["account"]["points_balance"] == 75
    assert me["account"]["stamps"] == 3
    assert [(e["kind"], e["delta"], e["balance_after"]) for e in me["ledger"]] == [
        ("stamps", 3, 3), ("points", 75, 75),
    ]
    assert all(e["reason"] == "Tuesday visit" for e in me["ledger"])
    with app.app_context():
        account = LoyaltyAccount.query.filter_by(user_id=ids["customer"]).one()
        assert PointsEntry.query.filter_by(account_id=account.id).count() == 2


def test_stamp_card_cap_prevents_overflow(app, client):
    make_users(app)
    login(client, "staff@example.com", "StrongPass123!")
    assert client.post("/api/loyalty/earn", json={"email": "customer@example.com", "points": 0,
                                                   "stamps": 8, "reason": "Eight coffees"}).status_code == 201
    capped = client.post("/api/loyalty/earn", json={"email": "customer@example.com", "points": 0,
                                                     "stamps": 5, "reason": "Five more coffees"})
    assert capped.status_code == 201
    assert capped.get_json()["account"]["stamps"] == 10
    full = client.post("/api/loyalty/earn", json={"email": "customer@example.com", "points": 0,
                                                   "stamps": 1, "reason": "Another coffee"})
    assert full.status_code == 409
    assert full.get_json()["error"] == "stamp_card_full"
    client.post("/api/auth/logout")
    login(client, "customer@example.com", "StrongPass123!")
    ledger = client.get("/api/loyalty/me").get_json()["ledger"]
    assert sum(e["delta"] for e in ledger if e["kind"] == "stamps") == 10


def test_tier_calculation_and_progress(app, client):
    make_users(app)
    assert [tier_for_points(p) for p in (0, 499, 500, 1199, 1200, 2499, 2500)] == [
        "Neighbour", "Neighbour", "Regular", "Regular", "Regular+", "Regular+", "House",
    ]
    login(client, "staff@example.com", "StrongPass123!")
    for points, expected in [(500, "Regular"), (700, "Regular+"), (1200, "Regular+"), (2500, "House")]:
        res = client.post("/api/loyalty/earn", json={"email": "customer@example.com", "points": points,
                                                      "reason": "Tier progression credit"})
        assert res.status_code == 201
        assert res.get_json()["account"]["tier"] == expected
    with app.app_context():
        account = LoyaltyAccount.query.join(User).filter(User.email == "customer@example.com").one()
        assert account.points_balance == 4900
        assert account.tier == "House"
    client.post("/api/auth/logout")
    login(client, "customer@example.com", "StrongPass123!")
    progress = client.get("/api/loyalty/me").get_json()["progress"]
    assert progress == {"tier": "House", "next_tier": None, "points_to_next": 0, "percent": 100}


def test_reward_redemption_deducts_and_issues_voucher(app, client):
    make_users(app)
    login(client, "admin@example.com", "StrongPass123!")
    reward = create_reward(client, "Morning Pastry", 180)
    client.post("/api/auth/logout")

    login(client, "customer@example.com", "StrongPass123!")
    missing = client.post(f"/api/rewards/{reward['id'] + 99}/redeem", json={})
    assert missing.status_code == 404

    client.post("/api/auth/logout")
    login(client, "staff@example.com", "StrongPass123!")
    assert client.post("/api/loyalty/earn", json={"email": "customer@example.com", "points": 200,
                                                   "reason": "Weekend order"}).status_code == 201
    client.post("/api/auth/logout")

    login(client, "customer@example.com", "StrongPass123!")
    redeem = client.post(f"/api/rewards/{reward['id']}/redeem", json={})
    assert redeem.status_code == 201
    voucher = redeem.get_json()["voucher"]
    assert voucher["code"].startswith("KK-") and len(voucher["code"]) == 9
    assert voucher["status"] == "active"
    assert voucher["reward_name"] == "Morning Pastry"
    assert redeem.get_json()["account"]["points_balance"] == 20
    me = client.get("/api/loyalty/me").get_json()
    assert me["account"]["points_balance"] == 20
    assert me["vouchers"][0]["code"] == voucher["code"]
    assert me["ledger"][0]["kind"] == "points"
    assert me["ledger"][0]["delta"] == -180
    assert me["ledger"][0]["balance_after"] == 20
    with app.app_context():
        assert Voucher.query.filter_by(code=voucher["code"]).one().status == "active"


def test_insufficient_balance_rejection(app, client):
    make_users(app)
    login(client, "admin@example.com", "StrongPass123!")
    reward = create_reward(client, "Ceramic Mug", 1400)
    client.post("/api/auth/logout")
    login(client, "customer@example.com", "StrongPass123!")
    res = client.post(f"/api/rewards/{reward['id']}/redeem", json={})
    assert res.status_code == 400
    assert res.get_json()["error"] == "insufficient_balance"
    assert "points" in res.get_json()["fields"]
    assert client.get("/api/loyalty/me").get_json()["vouchers"] == []
    assert client.get("/api/loyalty/me").get_json()["ledger"] == []


def test_stamp_reward_redemption(app, client):
    make_users(app)
    login(client, "admin@example.com", "StrongPass123!")
    reward = create_reward(client, "House Coffee", 0, 10)
    client.post("/api/auth/logout")
    login(client, "staff@example.com", "StrongPass123!")
    client.post("/api/loyalty/earn", json={"email": "customer@example.com", "points": 120,
                                            "stamps": 10, "reason": "Ten visits"})
    client.post("/api/auth/logout")
    login(client, "customer@example.com", "StrongPass123!")
    res = client.post(f"/api/rewards/{reward['id']}/redeem", json={})
    assert res.status_code == 201
    assert res.get_json()["account"]["stamps"] == 0
    assert res.get_json()["account"]["points_balance"] == 120
    me = client.get("/api/loyalty/me").get_json()
    assert me["ledger"][0]["kind"] == "stamps"
    assert me["ledger"][0]["delta"] == -10
    assert me["ledger"][0]["balance_after"] == 0


def test_voucher_single_use_enforcement(app, client):
    make_users(app)
    login(client, "admin@example.com", "StrongPass123!")
    reward = create_reward(client, "Morning Pastry", 100)
    client.post("/api/auth/logout")
    login(client, "staff@example.com", "StrongPass123!")
    client.post("/api/loyalty/earn", json={"email": "customer@example.com", "points": 100,
                                            "reason": "Morning order"})
    client.post("/api/auth/logout")
    login(client, "customer@example.com", "StrongPass123!")
    code = client.post(f"/api/rewards/{reward['id']}/redeem", json={}).get_json()["voucher"]["code"]
    client.post("/api/auth/logout")

    assert client.post(f"/api/vouchers/{code}/use", json={}).status_code == 401
    login(client, "customer@example.com", "StrongPass123!")
    assert client.post(f"/api/vouchers/{code}/use", json={}).status_code == 403
    client.post("/api/auth/logout")

    login(client, "staff@example.com", "StrongPass123!")
    assert client.post("/api/vouchers/NO-SUCH-CODE", json={}).status_code == 404
    used = client.post(f"/api/vouchers/{code.lower()}/use", json={})
    assert used.status_code == 200
    assert used.get_json()["voucher"]["status"] == "used"
    assert used.get_json()["voucher"]["redeemed_at"]
    again = client.post(f"/api/vouchers/{code}/use", json={})
    assert again.status_code == 409
    assert again.get_json()["error"] == "voucher_unavailable"
    with app.app_context():
        assert Voucher.query.filter_by(code=code).one().status == "used"


def test_rewards_crud_and_public_visibility(app, client):
    make_users(app)
    login(client, "staff@example.com", "StrongPass123!")
    assert client.post("/api/admin/rewards", json={"name": "X", "description": "Valid description",
                                                    "points_cost": 10}).status_code == 403
    client.post("/api/auth/logout")

    login(client, "admin@example.com", "StrongPass123!")
    assert client.post("/api/admin/rewards", json={"name": "Free", "description": "Nothing costs anything.",
                                                    "points_cost": 0, "stamps_cost": 0}).status_code == 400
    reward = create_reward(client, " seasonal ", 220, 0, sort_order=1)
    assert reward["name"] == "seasonal"
    assert client.get("/api/rewards").get_json()["rewards"][0]["points_cost"] == 220

    updated = client.put(f"/api/admin/rewards/{reward['id']}", json={
        "name": "Seasonal Treat", "description": "Baked each Friday morning.",
        "points_cost": 250, "stamps_cost": 0, "is_active": False, "sort_order": 2,
    })
    assert updated.status_code == 200
    assert updated.get_json()["reward"]["is_active"] is False
    assert client.get("/api/rewards").get_json()["rewards"] == []
    assert client.put("/api/admin/rewards/9999", json={"name": "No", "description": "Not found reward",
                                                       "points_cost": 10}).status_code == 404
    assert client.delete("/api/admin/rewards/9999").status_code == 404
    assert client.delete(f"/api/admin/rewards/{reward['id']}").status_code == 200
    assert client.delete(f"/api/admin/rewards/{reward['id']}").status_code == 404
    with app.app_context():
        assert Reward.query.count() == 0


def test_delete_reward_with_vouchers_conflicts(app, client):
    make_users(app)
    login(client, "admin@example.com", "StrongPass123!")
    reward = create_reward(client, "House Coffee", 0, 10)
    client.post("/api/auth/logout")
    login(client, "staff@example.com", "StrongPass123!")
    client.post("/api/loyalty/earn", json={"email": "customer@example.com", "points": 0,
                                            "stamps": 10, "reason": "Ten visits"})
    client.post("/api/auth/logout")
    login(client, "customer@example.com", "StrongPass123!")
    assert client.post(f"/api/rewards/{reward['id']}/redeem", json={}).status_code == 201
    client.post("/api/auth/logout")
    login(client, "admin@example.com", "StrongPass123!")
    res = client.delete(f"/api/admin/rewards/{reward['id']}")
    assert res.status_code == 409
    assert res.get_json()["error"] == "reward_in_use"


def test_admin_members_and_vouchers_listing(app, client):
    with app.app_context():
        ensure_users()
        seed_domain()
    login(client, "staff@minibuild.local", "StaffPass123!")
    members = client.get("/api/admin/members").get_json()["members"]
    assert len(members) == 3
    demo = next(m for m in members if m["user"]["email"] == "customer@minibuild.local")
    assert demo["account"]["points_balance"] == 600
    assert demo["account"]["stamps"] == 4
    assert demo["tier"] == "Regular"
    assert demo["voucher_count"] == 2
    assert len(demo["recent_entries"]) == 6
    vouchers = client.get("/api/admin/vouchers").get_json()["vouchers"]
    assert len(vouchers) == 2
    assert {v["status"] for v in vouchers} == {"active", "used"}
    assert all(v["member_email"] == "customer@minibuild.local" for v in vouchers)


def test_seed_is_idempotent(app):
    with app.app_context():
        ensure_users()
        first = seed_domain()
        assert first > 0
        second = seed_domain()
        assert second == 0
        assert Reward.query.count() == 4
        assert LoyaltyAccount.query.count() == 3
        assert Voucher.query.count() == 2
        assert PointsEntry.query.count() == 6


def test_api_error_envelope(client):
    bad_json = client.post("/api/auth/register", data="not json", content_type="application/json")
    assert bad_json.status_code == 400
    assert bad_json.get_json()["error"] == "validation_error"
    missing = client.get("/api/does-not-exist")
    assert missing.status_code == 404
    assert missing.get_json()["error"] == "not_found"
    wrong_method = client.delete("/api/rewards")
    assert wrong_method.status_code == 405
    assert wrong_method.get_json()["error"] == "method_not_allowed"
