"""Idempotent deterministic sales, product and inventory seed for Sable & Ember."""
import random
from datetime import date, timedelta

from .domain_models import InventorySnapshot, Product, Sale, SaleLine
from .extensions import db

PRODUCT_CATALOG = [
    ("EB-01", "House Espresso", "Espresso Bar", 450),
    ("EB-02", "Velvet Flat White", "Espresso Bar", 550),
    ("EB-03", "Oat Cappuccino", "Espresso Bar", 575),
    ("BK-01", "Brown Butter Croissant", "Bakery", 475),
    ("BK-02", "Cardamom Morning Bun", "Bakery", 525),
    ("BK-03", "Almond Danish", "Bakery", 500),
    ("FT-01", "Seasonal V60", "Filter & Tea", 600),
    ("FT-02", "Small-Batch Cold Brew", "Filter & Tea", 525),
    ("FT-03", "Hojicha Latte", "Filter & Tea", 575),
    ("RT-01", "House Beans 250g", "Retail", 1900),
    ("RT-02", "Stoneware Tumbler", "Retail", 2400),
    ("RT-03", "Espresso Blend Tin", "Retail", 1650),
]

# (ingredient_name, category, stock_qty, par_level, unit_cost_cents)
# Two items sit below par so the inventory alert panel has live findings.
INVENTORY_CATALOG = [
    ("Single-origin espresso beans", "Beans", 18.5, 24.0, 2200),
    ("Whole milk", "Dairy", 46.0, 50.0, 135),
    ("Oat milk", "Dairy", 9.0, 18.0, 210),
    ("Croissant dough", "Bakery", 32.0, 40.0, 180),
    ("Cardamom bun mix", "Bakery", 14.0, 20.0, 240),
    ("Seasonal filter lots", "Beans", 11.5, 16.0, 2600),
    ("Paper cups & lids", "Packaging", 280.0, 300.0, 14),
    ("Pastry boxes", "Packaging", 190.0, 200.0, 22),
    ("Retail bean bags", "Retail", 75.0, 90.0, 95),
    ("Ceramic tumblers", "Retail", 22.0, 30.0, 1150),
]

PAYMENT_METHODS = ["card", "card", "card", "mobile", "mobile", "cash", "gift"]
HOUR_WEIGHTS = [
    (7, 2), (8, 6), (9, 8), (10, 7), (11, 5), (12, 6),
    (13, 5), (14, 4), (15, 4), (16, 3), (17, 2),
]


def seed_domain():
    """Populate products, 90 days of sales/lines and 10 inventory snapshots.

    Every table is populated only when empty, so repeated `flask seed` runs are
    idempotent and never duplicate transactional history.
    """
    added = 0
    rng = random.Random(50)
    today = date.today()

    if Product.query.first() is None:
        for code, name, category, price in PRODUCT_CATALOG:
            db.session.add(Product(code=code, name=name, category=category,
                                   price_cents=price, is_active=True))
            added += 1
        db.session.flush()

    products = Product.query.all()
    if not products:
        return added

    if Sale.query.first() is None:
        hours = [hour for hour, _ in HOUR_WEIGHTS]
        weights = [weight for _, weight in HOUR_WEIGHTS]
        # Favour drinks and bakery items over retail inicket-sized orders.
        weighted_products = [p for p in products if p.category != "Retail"] + [p for p in products]
        for day_index in range(90):
            day = today - timedelta(days=89 - day_index)
            weekend_lift = 1 if day.weekday() >= 5 else 0
            sale_count = rng.randint(2 + weekend_lift, 5 + weekend_lift)
            sale_count = min(sale_count, 6)
            for seq in range(1, sale_count + 1):
                line_count = rng.randint(1, 3)
                chosen = rng.sample(weighted_products, k=min(line_count, len(weighted_products)))
                lines = []
                for product in chosen:
                    qty = 2 if product.category == "Retail" and rng.random() < 0.25 else 1
                    if rng.random() < 0.12 and product.category != "Retail":
                        qty += 1
                    lines.append((product, qty, product.price_cents * qty))
                subtotal = sum(line[2] for line in lines)
                discount = rng.choice([0, 0, 0, 25, 50, 100])
                discount = min(discount, subtotal - 1)
                tax = int(round((subtotal - discount) * 0.08))
                total = subtotal - discount + tax
                hour = rng.choices(hours, weights=weights, k=1)[0]
                sale = Sale(
                    receipt_no=f"SE-{day.strftime('%Y%m%d')}-{seq:03d}",
                    sale_date=day.isoformat(),
                    hour=hour,
                    payment_method=rng.choice(PAYMENT_METHODS),
                    total_cents=total,
                    tax_cents=tax,
                    discount_cents=discount,
                )
                db.session.add(sale)
                db.session.flush()
                for product, qty, line_cents in lines:
                    db.session.add(SaleLine(
                        sale_id=sale.id,
                        product_id=product.id,
                        quantity=qty,
                        unit_cents=product.price_cents,
                        line_cents=line_cents,
                    ))
                added += 1 + len(lines)

    if InventorySnapshot.query.first() is None:
        snapshot_date = today.isoformat()
        for name, category, stock, par, cost in INVENTORY_CATALOG:
            db.session.add(InventorySnapshot(
                snapshot_date=snapshot_date,
                ingredient_name=name,
                category=category,
                stock_qty=float(stock),
                par_level=float(par),
                unit_cost_cents=cost,
            ))
            added += 1

    db.session.flush()
    return added
