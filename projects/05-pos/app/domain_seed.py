"""Idempotent Counter OS catalogue, discounts and sample shift history."""
from datetime import datetime, time, timedelta

from .core_models import utcnow
from .domain_models import DiscountCode, Product, Sale
from .extensions import db
from .models import User
from .routes import create_sale

PRODUCTS = [
    # sku, name, category, price_cents, sort_order
    ("ESP-01", "Double Espresso", "Espresso", 350, 1),
    ("ESP-02", "Americano", "Espresso", 400, 2),
    ("ESP-03", "Flat White", "Espresso", 525, 3),
    ("ESP-04", "Cappuccino", "Espresso", 500, 4),
    ("ESP-05", "Latte", "Espresso", 550, 5),
    ("ESP-06", "Mocha", "Espresso", 625, 6),
    ("ESP-07", "Cortado", "Espresso", 425, 7),
    ("ESP-08", "Espresso Tonic", "Espresso", 650, 8),
    ("FLT-01", "Batch Brew", "Filter", 375, 11),
    ("FLT-02", "Pour Over", "Filter", 600, 12),
    ("FLT-03", "Cold Brew", "Filter", 550, 13),
    ("FLT-04", "Nitro Cold Brew", "Filter", 625, 14),
    ("FLT-05", "Matcha Latte", "Filter", 625, 15),
    ("BAK-01", "Butter Croissant", "Bakery", 425, 21),
    ("BAK-02", "Almond Croissant", "Bakery", 525, 22),
    ("BAK-03", "Cardamom Bun", "Bakery", 475, 23),
    ("BAK-04", "Banana Bread", "Bakery", 400, 24),
    ("RTL-01", "House Beans 250g", "Retail", 1850, 31),
]

DISCOUNTS = [
    ("STAFF20", 20),
    ("MORNING10", 10),
    ("LOYAL5", 5),
]


def seed_domain():
    """Populate products, discount codes and four completed sample sales."""
    added = 0
    for sku, name, category, price, order in PRODUCTS:
        if not Product.query.filter_by(sku=sku).first():
            db.session.add(Product(sku=sku, name=name, category=category,
                                   price_cents=price, is_active=True, sort_order=order))
            added += 1
    db.session.flush()

    for code, percent in DISCOUNTS:
        if not DiscountCode.query.filter_by(code=code).first():
            db.session.add(DiscountCode(code=code, percent_off=percent, is_active=True))
            added += 1
    db.session.flush()

    products = {p.sku: p for p in Product.query.all()}
    codes = {d.code: d for d in DiscountCode.query.all()}
    admin = User.query.filter_by(role="admin").first()
    staff = User.query.filter_by(role="staff").first()
    if not admin or not staff:
        return added

    today = utcnow().date()
    samples = [
        (today, datetime.combine(today, time(9, 14)), admin, "card", "MORNING10",
         [("ESP-03", 2), ("BAK-01", 1)]),
        (today, datetime.combine(today, time(11, 42)), staff, "mobile", None,
         [("FLT-02", 1), ("BAK-02", 2), ("RTL-01", 1)]),
        (today - timedelta(days=1), datetime.combine(today - timedelta(days=1), time(8, 25)), staff, "cash", "STAFF20",
         [("ESP-01", 2), ("FLT-01", 1), ("BAK-03", 1)]),
        (today - timedelta(days=1), datetime.combine(today - timedelta(days=1), time(15, 6)), admin, "card", "LOYAL5",
         [("ESP-05", 1), ("FLT-04", 1), ("BAK-04", 2)]),
    ]
    for idx, (day, created_at, cashier, method, code, entries) in enumerate(samples, start=1):
        receipt_no = f"R-{day:%Y%m%d}-9{idx:02d}"
        if Sale.query.filter_by(receipt_no=receipt_no).first():
            continue
        lines = [{
            "product_id": products[sku].id,
            "product_name": products[sku].name,
            "unit_price_cents": products[sku].price_cents,
            "quantity": qty,
        } for sku, qty in entries]
        sale = create_sale(cashier, lines, codes.get(code), method, created_at=created_at)
        sale.receipt_no = receipt_no
        added += 1
    return added
