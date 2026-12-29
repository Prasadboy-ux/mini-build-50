"""Idempotent demo ledger, rewards and vouchers for Kin & Kettle."""
from .core_models import utcnow
from .domain_models import (
    LoyaltyAccount,
    PointsEntry,
    Reward,
    Voucher,
    ensure_account,
    tier_for_points,
)
from .extensions import db
from .models import User
from .seed import ensure_users

REWARDS = [
    ("House Coffee", "Any house blend or single-origin filter, brewed to order.", 0, 10, 1),
    ("Morning Pastry", "Yesterday's favourites, warm from the oven until noon.", 180, 0, 2),
    ("Slow Breakfast for Two", "Two plates, two coffees, and an unhurried table.", 600, 0, 3),
    ("Kin & Kettle Ceramic Mug", "Hand-glazed stoneware mug made for our regulars.", 1400, 0, 4),
]


def seed_domain():
    """Populate accounts, rewards, opening ledger entries and two demo vouchers."""
    ensure_users()
    created = 0

    for user in User.query.all():
        before = LoyaltyAccount.query.filter_by(user_id=user.id).first()
        ensure_account(user)
        if before is None:
            created += 1

    rewards = {}
    for name, description, points_cost, stamps_cost, sort_order in REWARDS:
        reward = Reward.query.filter_by(name=name).first()
        if reward is None:
            reward = Reward(name=name, description=description, points_cost=points_cost,
                            stamps_cost=stamps_cost, is_active=True, sort_order=sort_order)
            db.session.add(reward)
            created += 1
        rewards[name] = reward
    db.session.flush()

    customer = User.query.filter_by(email="customer@minibuild.local").first()
    if customer:
        account = ensure_account(customer)
        if not PointsEntry.query.filter_by(account_id=account.id).first():
            history = [
                (600, "points", "Opening neighbour bonus", 600),
                (10, "stamps", "Ten morning coffee visits", 10),
                (-10, "stamps", "Redeemed: House Coffee", 0),
                (4, "stamps", "Four more morning coffees", 4),
                (180, "points", "Weekend pastry order", 780),
                (-180, "points", "Redeemed: Morning Pastry", 600),
            ]
            for delta, kind, reason, balance_after in history:
                db.session.add(PointsEntry(account_id=account.id, delta=delta, kind=kind,
                                           reason=reason, balance_after=balance_after))
            account.points_balance = 600
            account.stamps = 4
            account.tier = tier_for_points(600)
            created += len(history)

        for code, reward_name, status, redeemed_at in [
            ("KK-7M4Q2T", "House Coffee", "active", None),
            ("KK-9P3H8R", "Morning Pastry", "used", utcnow()),
        ]:
            if not Voucher.query.filter_by(code=code).first():
                db.session.add(Voucher(
                    code=code, account_id=account.id,
                    reward_id=rewards[reward_name].id,
                    status=status, redeemed_at=redeemed_at,
                ))
                created += 1

    db.session.commit()
    return created
