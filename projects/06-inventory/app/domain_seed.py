"""Idempotent demo seed data for Mill & Stock."""
from datetime import date

from .domain_models import Ingredient, Purchase, PurchaseItem, StockMovement, Supplier
from .extensions import db
from .models import User

SUPPLIERS = [
    ("Northstar Roasters", "Mara Lind", "orders@northstarroast.example", 3),
    ("Cloverfield Dairy", "Owen Price", "supply@cloverfield.example", 2),
    ("Hearth & Grain Mill", "Tessa Cho", "desk@hearthgrain.example", 5),
    ("Valley Fresh Produce", "Ravi Patel", "sales@valleyfresh.example", 1),
]

# sku, name, category, unit, current_qty, par_level, unit_cost_cents, supplier name
INGREDIENTS = [
    ("COF-001", "House Espresso Blend", "Coffee", "kg", 18.5, 25, 2400, "Northstar Roasters"),
    ("COF-002", "Decaf Single Origin", "Coffee", "kg", 6.0, 10, 2850, "Northstar Roasters"),
    ("COF-003", "Filter Lot Colombia", "Coffee", "kg", 22.0, 15, 2600, "Northstar Roasters"),
    ("DAI-001", "Whole Milk", "Dairy", "L", 24.0, 60, 135, "Cloverfield Dairy"),
    ("DAI-002", "Oat Barista Milk", "Dairy", "L", 48.0, 40, 245, "Cloverfield Dairy"),
    ("DAI-003", "Cultured Butter", "Dairy", "kg", 9.5, 12, 980, "Cloverfield Dairy"),
    ("BAK-001", "Bread Flour", "Bakery", "kg", 85.0, 100, 115, "Hearth & Grain Mill"),
    ("BAK-002", "Whole Wheat Flour", "Bakery", "kg", 42.0, 35, 130, "Hearth & Grain Mill"),
    ("BAK-003", "Baking Powder", "Bakery", "kg", 4.2, 6, 620, "Hearth & Grain Mill"),
    ("PAN-001", "Cane Sugar", "Pantry", "kg", 38.0, 25, 160, "Hearth & Grain Mill"),
    ("PAN-002", "Dark Chocolate 70%", "Pantry", "kg", 5.0, 12, 1650, "Northstar Roasters"),
    ("PAN-003", "Vanilla Extract", "Pantry", "L", 3.0, 2, 4200, "Hearth & Grain Mill"),
    ("PAN-004", "Sea Salt Flakes", "Pantry", "kg", 11.0, 8, 780, "Hearth & Grain Mill"),
    ("PRD-001", "Lemons", "Produce", "kg", 12.5, 15, 320, "Valley Fresh Produce"),
    ("PRD-002", "Blueberries", "Produce", "kg", 8.0, 10, 890, "Valley Fresh Produce"),
    ("PRD-003", "Fresh Mint", "Produce", "bunch", 40.0, 30, 95, "Valley Fresh Produce"),
]

# sku, kind, signed delta, reason, reference, actor email
MOVEMENTS = [
    ("COF-001", "in", 20.0, "Weekly roast delivery", "PO-2401", "admin@minibuild.local"),
    ("DAI-001", "in", 50.0, "Dairy delivery", "PO-2401", "admin@minibuild.local"),
    ("DAI-001", "out", -26.0, "Morning service draw", "SHIFT-AM", "staff@minibuild.local"),
    ("PRD-001", "out", -7.5, "Citrus prep", "SHIFT-AM", "staff@minibuild.local"),
    ("PAN-001", "adjust", 2.5, "Cycle count correction", "COUNT-112", "staff@minibuild.local"),
    ("PAN-002", "out", -4.0, "Pastry production", "SHIFT-PM", "staff@minibuild.local"),
]

# po_number, supplier name, ordered_date, status, notes, [(sku, qty, unit_cost_cents), ...]
PURCHASES = [
    ("PO-2401", "Northstar Roasters", date(2026, 12, 18), "received", "Weekly roast and dairy drop.",
     [("COF-001", 20.0, 2400), ("DAI-001", 50.0, 135), ("PAN-001", 25.0, 160)]),
    ("PO-2402", "Cloverfield Dairy", date(2026, 12, 24), "ordered", "Replenish dairy ahead of weekend.",
     [("DAI-001", 60.0, 135), ("DAI-003", 10.0, 980)]),
    ("PO-2403", "Valley Fresh Produce", date(2026, 12, 26), "ordered", "Produce top-up for morning prep.",
     [("PRD-001", 18.0, 320), ("PRD-002", 12.0, 890)]),
]


def seed_domain():
    """Populate suppliers, ingredients, movements and POs once (idempotent)."""
    added = 0
    supplier_map = {}
    for name, contact, email, lead_days in SUPPLIERS:
        supplier = Supplier.query.filter_by(name=name).first()
        if supplier is None:
            supplier = Supplier(name=name, contact=contact, email=email, lead_days=lead_days, is_active=True)
            db.session.add(supplier)
            added += 1
        supplier_map[name] = supplier
    db.session.flush()

    ingredient_map = {}
    for sku, name, category, unit, qty, par, cents, supplier_name in INGREDIENTS:
        ingredient = Ingredient.query.filter_by(sku=sku).first()
        if ingredient is None:
            ingredient = Ingredient(
                sku=sku, name=name, category=category, unit=unit,
                current_qty=qty, par_level=par, unit_cost_cents=cents,
                supplier_id=supplier_map[supplier_name].id, is_active=True,
            )
            db.session.add(ingredient)
            added += 1
        ingredient_map[sku] = ingredient
    db.session.flush()

    actor_map = {u.email: u.id for u in User.query.all()}
    if StockMovement.query.count() == 0:
        for sku, kind, delta, reason, reference, actor_email in MOVEMENTS:
            db.session.add(StockMovement(
                ingredient_id=ingredient_map[sku].id, kind=kind, quantity=delta,
                reason=reason, reference=reference, created_by=actor_map.get(actor_email),
            ))
            added += 1

    for po_number, supplier_name, ordered_date, status, notes, lines in PURCHASES:
        if Purchase.query.filter_by(po_number=po_number).first():
            continue
        purchase = Purchase(
            po_number=po_number, supplier_id=supplier_map[supplier_name].id,
            ordered_date=ordered_date, status=status, notes=notes,
            total_cents=sum(int(round(qty * cents)) for _, qty, cents in lines),
        )
        for sku, qty, cents in lines:
            purchase.items.append(PurchaseItem(
                ingredient_id=ingredient_map[sku].id, quantity=qty, unit_cost_cents=cents,
            ))
        db.session.add(purchase)
        added += 1
    return added
