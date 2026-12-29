"""Kin & Kettle — loyalty ledger, rewards and voucher models with server-side rules."""
import secrets

from sqlalchemy import text

from .core_models import utcnow
from .extensions import db

STAMP_CARD_SIZE = 10
CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
TIERS = [
    {"name": "Neighbour", "min_points": 0},
    {"name": "Regular", "min_points": 500},
    {"name": "Regular+", "min_points": 1200},
    {"name": "House", "min_points": 2500},
]


class LoyaltyError(Exception):
    """Domain-level error translated into the standard JSON error envelope."""

    def __init__(self, status, code, message, fields=None):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.fields = fields or {}


def tier_for_points(points):
    tier = TIERS[0]["name"]
    for step in TIERS:
        if points >= step["min_points"]:
            tier = step["name"]
    return tier


def tier_progress(points):
    current = tier_for_points(points)
    index = next(i for i, step in enumerate(TIERS) if step["name"] == current)
    if index + 1 >= len(TIERS):
        return {"tier": current, "next_tier": None, "points_to_next": 0, "percent": 100}
    floor = TIERS[index]["min_points"]
    ceiling = TIERS[index + 1]["min_points"]
    percent = max(0, min(100, round(((points - floor) / (ceiling - floor)) * 100)))
    return {
        "tier": current,
        "next_tier": TIERS[index + 1]["name"],
        "points_to_next": ceiling - points,
        "percent": percent,
    }


def _code(length, prefix=""):
    return prefix + "".join(secrets.choice(CODE_ALPHABET) for _ in range(length))


def generate_member_code():
    for _ in range(30):
        code = f"KK-{_code(4)}-{_code(4)}"
        if not LoyaltyAccount.query.filter_by(member_code=code).first():
            return code
    raise RuntimeError("Could not allocate a unique member code.")


def generate_voucher_code():
    for _ in range(30):
        code = f"KK-{_code(6)}"
        if not Voucher.query.filter_by(code=code).first():
            return code
    raise RuntimeError("Could not allocate a unique voucher code.")


def iso(value):
    return value.isoformat() + "Z" if value else None


class LoyaltyAccount(db.Model):
    __tablename__ = "loyalty_accounts"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), unique=True, nullable=False, index=True)
    member_code = db.Column(db.String(32), unique=True, nullable=False)
    points_balance = db.Column(db.Integer, nullable=False, default=0)
    stamps = db.Column(db.Integer, nullable=False, default=0)
    tier = db.Column(db.String(24), nullable=False, default="Neighbour")
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    user = db.relationship("User", backref=db.backref("loyalty_account", uselist=False))
    entries = db.relationship("PointsEntry", backref="account", order_by="desc(PointsEntry.id)")
    vouchers = db.relationship("Voucher", backref="account", order_by="desc(Voucher.id)")

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "member_code": self.member_code,
            "points_balance": self.points_balance,
            "stamps": self.stamps,
            "tier": self.tier,
            "created_at": iso(self.created_at),
        }


class PointsEntry(db.Model):
    __tablename__ = "points_entries"

    id = db.Column(db.Integer, primary_key=True)
    account_id = db.Column(db.Integer, db.ForeignKey("loyalty_accounts.id"), nullable=False, index=True)
    delta = db.Column(db.Integer, nullable=False)
    kind = db.Column(db.String(16), nullable=False)
    reason = db.Column(db.String(255), nullable=False)
    balance_after = db.Column(db.Integer, nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "account_id": self.account_id,
            "delta": self.delta,
            "kind": self.kind,
            "reason": self.reason,
            "balance_after": self.balance_after,
            "created_at": iso(self.created_at),
        }


class Reward(db.Model):
    __tablename__ = "rewards"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    description = db.Column(db.Text, nullable=False)
    points_cost = db.Column(db.Integer, nullable=False, default=0)
    stamps_cost = db.Column(db.Integer, nullable=False, default=0)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    sort_order = db.Column(db.Integer, nullable=False, default=0)

    def to_dict(self):
        return {c.name: getattr(self, c.name) for c in self.__table__.columns}


class Voucher(db.Model):
    __tablename__ = "vouchers"

    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(32), unique=True, nullable=False, index=True)
    account_id = db.Column(db.Integer, db.ForeignKey("loyalty_accounts.id"), nullable=False, index=True)
    reward_id = db.Column(db.Integer, db.ForeignKey("rewards.id"), nullable=False, index=True)
    status = db.Column(db.String(16), nullable=False, default="active")
    issued_at = db.Column(db.DateTime, nullable=False, default=utcnow)
    redeemed_at = db.Column(db.DateTime, nullable=True)

    reward = db.relationship("Reward")

    def to_dict(self):
        reward = self.reward
        return {
            "id": self.id,
            "code": self.code,
            "account_id": self.account_id,
            "reward_id": self.reward_id,
            "reward_name": reward.name if reward else "Retired reward",
            "status": self.status,
            "issued_at": iso(self.issued_at),
            "redeemed_at": iso(self.redeemed_at),
        }


def ensure_account(user):
    """Create a loyalty account on first loyalty access (including after registration)."""
    account = LoyaltyAccount.query.filter_by(user_id=user.id).first()
    if account:
        return account
    account = LoyaltyAccount(
        user_id=user.id,
        member_code=generate_member_code(),
        points_balance=0,
        stamps=0,
        tier="Neighbour",
    )
    db.session.add(account)
    db.session.commit()
    return account


def credit_account(account, points=0, stamps=0, reason="Counter credit"):
    """Add points and/or stamps with a matching ledger entry in one transaction."""
    add_points = max(0, int(points))
    add_stamps = max(0, int(stamps))
    room = max(0, STAMP_CARD_SIZE - account.stamps)
    applied_stamps = min(add_stamps, room)
    if add_stamps > 0 and applied_stamps == 0:
        raise LoyaltyError(409, "stamp_card_full", "The 10-stamp card is full. Redeem a stamp reward first.")

    if add_points:
        account.points_balance += add_points
        account.tier = tier_for_points(account.points_balance)
        db.session.add(PointsEntry(
            account_id=account.id, delta=add_points, kind="points",
            reason=reason, balance_after=account.points_balance,
        ))
    if applied_stamps:
        account.stamps += applied_stamps
        db.session.add(PointsEntry(
            account_id=account.id, delta=applied_stamps, kind="stamps",
            reason=reason, balance_after=account.stamps,
        ))
    db.session.commit()
    return {"account": account, "points_added": add_points, "stamps_added": applied_stamps}


def redeem_reward(account, reward):
    """Atomically check balances, deduct costs, log the ledger and issue a voucher."""
    if not reward or not reward.is_active:
        raise LoyaltyError(404, "not_found", "That reward is not available.")
    fields = {}
    if account.points_balance < reward.points_cost:
        fields["points"] = "Not enough points for this reward."
    if account.stamps < reward.stamps_cost:
        fields["stamps"] = "Not enough coffee stamps for this reward."
    if fields:
        raise LoyaltyError(400, "insufficient_balance", "Your balance is too low for this reward.", fields=fields)

    if reward.points_cost:
        result = db.session.execute(
            text("UPDATE loyalty_accounts SET points_balance = points_balance - :cost "
                 "WHERE id = :id AND points_balance >= :cost"),
            {"cost": reward.points_cost, "id": account.id},
        )
        if result.rowcount != 1:
            db.session.rollback()
            raise LoyaltyError(409, "insufficient_balance", "Your points balance changed. Please try again.")
    if reward.stamps_cost:
        result = db.session.execute(
            text("UPDATE loyalty_accounts SET stamps = stamps - :cost "
                 "WHERE id = :id AND stamps >= :cost"),
            {"cost": reward.stamps_cost, "id": account.id},
        )
        if result.rowcount != 1:
            db.session.rollback()
            raise LoyaltyError(409, "insufficient_balance", "Your stamp balance changed. Please try again.")

    row = db.session.execute(
        text("SELECT points_balance, stamps FROM loyalty_accounts WHERE id = :id"),
        {"id": account.id},
    ).one()
    new_points, new_stamps = row.points_balance, row.stamps
    new_tier = tier_for_points(new_points)
    if new_tier != account.tier:
        db.session.execute(
            text("UPDATE loyalty_accounts SET tier = :tier WHERE id = :id"),
            {"tier": new_tier, "id": account.id},
        )
    db.session.expire(account)

    if reward.points_cost:
        db.session.add(PointsEntry(
            account_id=account.id, delta=-reward.points_cost, kind="points",
            reason=f"Redeemed: {reward.name}", balance_after=new_points,
        ))
    if reward.stamps_cost:
        db.session.add(PointsEntry(
            account_id=account.id, delta=-reward.stamps_cost, kind="stamps",
            reason=f"Redeemed: {reward.name}", balance_after=new_stamps,
        ))

    voucher = Voucher(
        code=generate_voucher_code(),
        account_id=account.id,
        reward_id=reward.id,
        status="active",
    )
    db.session.add(voucher)
    db.session.commit()
    return voucher, account


def use_voucher(code):
    """Mark an active voucher used exactly once using an atomic conditional update."""
    clean_code = (code or "").strip().upper()
    updated = db.session.execute(
        db.update(Voucher)
        .where(Voucher.code == clean_code, Voucher.status == "active")
        .values(status="used", redeemed_at=utcnow())
    )
    if updated.rowcount == 0:
        db.session.rollback()
        voucher = Voucher.query.filter_by(code=clean_code).first()
        if not voucher:
            raise LoyaltyError(404, "not_found", "No voucher found with that code.")
        raise LoyaltyError(409, "voucher_unavailable", f"This voucher has already been {voucher.status}.")
    db.session.commit()
    return Voucher.query.filter_by(code=clean_code).one()
