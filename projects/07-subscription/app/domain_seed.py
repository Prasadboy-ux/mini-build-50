"""Idempotent demo catalogue, plans, subscriptions, invoices and orders."""
from datetime import timedelta

from .core_models import utcnow
from .domain_models import CoffeeProduct, Invoice, Order, Plan, Subscription
from .extensions import db
from .routes import compute_amount_cents, unique_code


PRODUCTS = [
    ("Huila Reserve", "Colombia · Huila", "Dark chocolate, toasted almond, cane sugar", 250, 1600, "coffee-beans.jpg", 1),
    ("Nyeri AA", "Kenya · Nyeri", "Blackcurrant, hibiscus, grapefruit", 250, 2100, "coffee-flatlay.jpg", 2),
    ("Solstice House Blend", "Brazil + Colombia", "Milk chocolate, hazelnut, caramel", 250, 1500, "coffee-cup.jpg", 3),
    ("Ethiopia Guji", "Ethiopia · Guji", "Bergamot, peach, jasmine", 250, 1900, "pour-over.jpg", 4),
    ("Sumatra Mandheling", "Indonesia · Sumatra", "Cedar, molasses, dark cocoa", 500, 2800, "coffee-roast.jpg", 5),
]

PLANS = [
    ("Weekly", 7, 10.0, "A fresh bag every seven days, roasted the morning it ships.", 1),
    ("Biweekly", 14, 7.5, "Every other week — the rhythm for daily drinkers.", 2),
    ("Monthly", 30, 5.0, "One delivery a month, with a gentle 5% member saving.", 3),
]


def seed_domain():
    from .models import User
    from .seed import ensure_users

    added = 0
    ensure_users()

    for name, origin, notes, bag_size_g, price_cents, image, order in PRODUCTS:
        if not CoffeeProduct.query.filter_by(name=name).first():
            db.session.add(CoffeeProduct(name=name, origin=origin, notes=notes, bag_size_g=bag_size_g,
                                         price_cents=price_cents, image=image, is_active=True, sort_order=order))
            added += 1
    for name, cadence_days, discount_percent, description, order in PLANS:
        if not Plan.query.filter_by(name=name).first():
            db.session.add(Plan(name=name, cadence_days=cadence_days, discount_percent=discount_percent,
                                description=description, is_active=True, sort_order=order))
            added += 1
    db.session.flush()

    customer = db.session.query(User).filter_by(email="customer@minibuild.local").first()
    if customer is None:
        return added

    weekly = Plan.query.filter_by(name="Weekly").first()
    biweekly = Plan.query.filter_by(name="Biweekly").first()
    huila = CoffeeProduct.query.filter_by(name="Huila Reserve").first()
    house = CoffeeProduct.query.filter_by(name="Solstice House Blend").first()
    today = utcnow().date()

    demos = [
        ("SOL-DEMO-WEEKLY", huila, weekly, "whole", 2, 21, -3),
        ("SOL-DEMO-BIWEEKLY", house, biweekly, "filter", 1, 28, -5),
    ]
    for code, product, plan, grind, quantity, started_days_ago, next_offset in demos:
        if not product or not plan or Subscription.query.filter_by(code=code).first():
            continue
        started = today - timedelta(days=started_days_ago)
        next_billing = today + timedelta(days=next_offset)
        sub = Subscription(
            code=code,
            user_id=customer.id,
            product_id=product.id,
            plan_id=plan.id,
            grind=grind,
            quantity=quantity,
            status="active",
            started_at=utcnow() - timedelta(days=started_days_ago),
            next_billing_date=next_billing.isoformat(),
            cancelled_at=None,
        )
        db.session.add(sub)
        db.session.flush()
        amount = compute_amount_cents(product, plan, quantity)
        period_start = started
        index = 0
        while period_start < next_billing:
            period_end = period_start + timedelta(days=plan.cadence_days)
            if period_end > next_billing:
                period_end = next_billing
            invoice = Invoice(
                invoice_no=unique_code(Invoice, "invoice_no", "INV"),
                subscription_id=sub.id,
                amount_cents=amount,
                period_start=period_start.isoformat(),
                period_end=period_end.isoformat(),
                status="paid",
                created_at=utcnow() - timedelta(days=(next_billing - period_start).days),
            )
            db.session.add(invoice)
            db.session.flush()
            db.session.add(Order(
                order_no=unique_code(Order, "order_no", "ORD"),
                invoice_id=invoice.id,
                subscription_id=sub.id,
                user_id=customer.id,
                status="delivered" if index < 2 else "scheduled",
                created_at=invoice.created_at,
            ))
            period_start = period_end
            index += 1
        added += 1
    return added
