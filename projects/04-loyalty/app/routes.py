"""Kin & Kettle — loyalty ledger, rewards catalogue and counter console API."""
from collections import defaultdict

from flask import Blueprint

from .auth import current_user, login_required, roles_required
from .domain_models import (
    TIERS,
    LoyaltyAccount,
    LoyaltyError,
    PointsEntry,
    Reward,
    Voucher,
    credit_account,
    ensure_account,
    redeem_reward,
    tier_for_points,
    tier_progress,
    use_voucher,
)
from .extensions import db
from .models import User
from .security import api_error, csv_response, json_body, validate

api_bp = Blueprint("api", __name__, url_prefix="/api")

EARN_SCHEMA = {
    "user_id": {"type": "int", "min": 1},
    "email": {"type": "email", "max_len": 255},
    "points": {"type": "int", "min": 0, "max": 100000, "default": 0},
    "stamps": {"type": "int", "min": 0, "max": 10, "default": 0},
    "reason": {"required": True, "type": "str", "min_len": 3, "max_len": 255},
}
REWARD_SCHEMA = {
    "name": {"required": True, "type": "str", "min_len": 2, "max_len": 120},
    "description": {"required": True, "type": "str", "min_len": 5, "max_len": 500},
    "points_cost": {"type": "int", "min": 0, "max": 100000, "default": 0},
    "stamps_cost": {"type": "int", "min": 0, "max": 10, "default": 0},
    "is_active": {"type": "bool", "default": True},
    "sort_order": {"type": "int", "min": 0, "max": 999, "default": 0},
}


@api_bp.errorhandler(LoyaltyError)
def handle_loyalty_error(exc):
    return api_error(exc.status, exc.code, exc.message, fields=exc.fields)


@api_bp.get("/loyalty/me")
@login_required
def loyalty_me():
    user = current_user()
    account = ensure_account(user)
    ledger = (PointsEntry.query.filter_by(account_id=account.id)
              .order_by(PointsEntry.id.desc()).limit(100).all())
    vouchers = (Voucher.query.filter_by(account_id=account.id)
                .order_by(Voucher.id.desc()).all())
    return {
        "user": user.to_dict(),
        "account": account.to_dict(),
        "progress": tier_progress(account.points_balance),
        "tiers": TIERS,
        "ledger": [e.to_dict() for e in ledger],
        "vouchers": [v.to_dict() for v in vouchers],
    }


@api_bp.get("/loyalty/export.csv")
@login_required
def export_my_ledger_csv():
    user = current_user()
    account = ensure_account(user)
    ledger = PointsEntry.query.filter_by(account_id=account.id).order_by(PointsEntry.id.desc()).all()
    rows = [
        [e.created_at.isoformat() + "Z", account.member_code, e.kind, e.delta, e.balance_after, e.reason]
        for e in ledger
    ]
    return csv_response(
        ["Created UTC", "Member Code", "Type", "Delta", "Balance After", "Reason"],
        rows,
        f"kin-kettle-ledger-{account.member_code}.csv",
    )


@api_bp.post("/loyalty/earn")
@roles_required("admin", "staff")
def loyalty_earn():
    raw = json_body()
    by_id = raw.get("user_id") not in (None, "")
    by_email = raw.get("email") not in (None, "")
    if by_id == by_email:
        return api_error(400, "validation_error", "Provide either a member ID or an email address.",
                         fields={"user_id": "Choose one member identifier.", "email": "Choose one member identifier."})
    data = validate(raw, EARN_SCHEMA)
    if data.get("points", 0) == 0 and data.get("stamps", 0) == 0:
        return api_error(400, "validation_error", "Add at least one point or coffee stamp.",
                         fields={"points": "Add points or stamps."})
    if by_id:
        user = db.session.get(User, data["user_id"])
    else:
        user = User.query.filter_by(email=data["email"]).first()
    if not user:
        return api_error(404, "not_found", "No member found with those details.")
    account = ensure_account(user)
    result = credit_account(account, data["points"], data["stamps"], data["reason"])
    return {
        "message": f"Credited {result['points_added']} points and {result['stamps_added']} stamps to {user.name}.",
        "account": result["account"].to_dict(),
        "progress": tier_progress(result["account"].points_balance),
    }, 201


@api_bp.get("/rewards")
def public_rewards():
    rewards = Reward.query.filter_by(is_active=True).order_by(Reward.sort_order, Reward.id).all()
    return {"rewards": [r.to_dict() for r in rewards], "tiers": TIERS}


@api_bp.post("/rewards/<int:reward_id>/redeem")
@login_required
def redeem(reward_id):
    user = current_user()
    account = ensure_account(user)
    reward = db.session.get(Reward, reward_id)
    voucher, account = redeem_reward(account, reward)
    return {
        "message": f"Voucher issued for {reward.name}.",
        "voucher": voucher.to_dict(),
        "account": account.to_dict(),
        "progress": tier_progress(account.points_balance),
    }, 201


@api_bp.post("/vouchers/<code>/use")
@roles_required("admin", "staff")
def consume_voucher(code):
    voucher = use_voucher(code)
    return {"message": f"Voucher {voucher.code} redeemed at the counter.", "voucher": voucher.to_dict()}


@api_bp.get("/admin/members")
@roles_required("admin", "staff")
def admin_members():
    users = User.query.order_by(User.id).all()
    accounts = {a.user_id: a for a in LoyaltyAccount.query.all()}
    recent = defaultdict(list)
    for entry in PointsEntry.query.order_by(PointsEntry.id.desc()).all():
        if len(recent[entry.account_id]) < 6:
            recent[entry.account_id].append(entry.to_dict())
    voucher_counts = defaultdict(int)
    for row in db.session.query(Voucher.account_id, db.func.count(Voucher.id)).group_by(Voucher.account_id):
        voucher_counts[row[0]] = row[1]
    items = []
    for user in users:
        account = accounts.get(user.id) or ensure_account(user)
        items.append({
            "user": user.to_dict(),
            "account": account.to_dict(),
            "tier": tier_for_points(account.points_balance),
            "voucher_count": voucher_counts[account.id],
            "recent_entries": recent[account.id],
        })
    items.sort(key=lambda m: (-m["account"]["points_balance"], m["user"]["id"]))
    return {"members": items}


@api_bp.get("/admin/members/export.csv")
@roles_required("admin", "staff")
def export_members_csv():
    users = User.query.order_by(User.id).all()
    accounts = {a.user_id: a for a in LoyaltyAccount.query.all()}
    rows = []
    for user in users:
        account = accounts.get(user.id) or ensure_account(user)
        rows.append([
            account.member_code,
            user.name,
            user.email,
            tier_for_points(account.points_balance),
            account.points_balance,
            account.stamps,
        ])
    return csv_response(
        ["Member Code", "Name", "Email", "Tier", "Points", "Stamps"],
        rows,
        "kin-kettle-members.csv",
    )


@api_bp.get("/admin/vouchers")
@roles_required("admin", "staff")
def admin_vouchers():
    rows = (db.session.query(Voucher, LoyaltyAccount, User)
            .join(LoyaltyAccount, Voucher.account_id == LoyaltyAccount.id)
            .join(User, LoyaltyAccount.user_id == User.id)
            .order_by(Voucher.id.desc()).all())
    items = []
    for voucher, account, user in rows:
        item = voucher.to_dict()
        item["member_name"] = user.name
        item["member_email"] = user.email
        item["member_code"] = account.member_code
        items.append(item)
    return {"vouchers": items}


@api_bp.get("/admin/rewards")
@roles_required("admin")
def admin_rewards():
    rewards = Reward.query.order_by(Reward.sort_order, Reward.id).all()
    return {"rewards": [r.to_dict() for r in rewards]}


@api_bp.post("/admin/rewards")
@roles_required("admin")
def create_reward():
    data = validate(json_body(), REWARD_SCHEMA)
    if data["points_cost"] == 0 and data["stamps_cost"] == 0:
        return api_error(400, "validation_error", "A reward must cost points or coffee stamps.",
                         fields={"points_cost": "Set a points or stamp cost."})
    reward = Reward(**data)
    db.session.add(reward)
    db.session.commit()
    return {"reward": reward.to_dict()}, 201


@api_bp.put("/admin/rewards/<int:reward_id>")
@roles_required("admin")
def update_reward(reward_id):
    reward = db.session.get(Reward, reward_id)
    if not reward:
        return api_error(404, "not_found", "Reward not found.")
    data = validate(json_body(), REWARD_SCHEMA)
    if data["points_cost"] == 0 and data["stamps_cost"] == 0:
        return api_error(400, "validation_error", "A reward must cost points or coffee stamps.",
                         fields={"points_cost": "Set a points or stamp cost."})
    for key, value in data.items():
        setattr(reward, key, value)
    db.session.commit()
    return {"reward": reward.to_dict()}


@api_bp.delete("/admin/rewards/<int:reward_id>")
@roles_required("admin")
def delete_reward(reward_id):
    reward = db.session.get(Reward, reward_id)
    if not reward:
        return api_error(404, "not_found", "Reward not found.")
    if Voucher.query.filter_by(reward_id=reward.id).first():
        return api_error(409, "reward_in_use", "This reward has issued vouchers. Deactivate it instead.")
    db.session.delete(reward)
    db.session.commit()
    return {"ok": True}
