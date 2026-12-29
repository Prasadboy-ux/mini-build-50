"""Idempotent demonstration data for Grand Table Catering."""
from datetime import date, timedelta

from .core_models import User
from .domain_models import AddOn, Customer, Package, Quote, QuoteItem, StageLog
from .extensions import db
from .quoting import build_breakdown

PACKAGES = [
    ("morning-meeting", "Morning Meeting", "A punctual, polished coffee break that keeps the room focused.",
     1400, 3500, 10, 120, "brunch-table.jpg"),
    ("brunch-buffet", "Brunch Buffet", "Generous shared plates and a barista station for relaxed gatherings.",
     2600, 6500, 15, 200, "catering.jpg"),
    ("afternoon-tea", "Afternoon Tea", "Fine leaf teas, delicate pastries and a quiet touch of ceremony.",
     1900, 4500, 12, 150, "event-hall.jpg"),
    ("full-day-conference", "Full-Day Conference", "From first coffee to mid-afternoon reset, with a dedicated barista.",
     4200, 11000, 20, 200, "pastry.jpg"),
]

ADDONS = [
    ("oat-milk", "Extra oat barista milk", 200, "per_guest"),
    ("cold-brew", "Cold brew carafe", 400, "per_guest"),
    ("vegan-pastry", "Vegan pastry selection", 500, "per_guest"),
    ("seasonal-fruit", "Seasonal fruit & berries", 350, "per_guest"),
    ("table-florals", "Table florals", 4500, "flat"),
    ("extra-barista", "Additional barista hour", 3500, "flat"),
]

CUSTOMERS = [
    ("Alex Morgan", "alex.morgan@example.com", "(503) 555-0142", "Northline Studio"),
    ("Priya Nair", "priya@meridian.co", "(503) 555-0188", "Meridian Press"),
    ("Samuel Reed", "samuel.reed@example.org", "(503) 555-0117", "Reed & Co."),
]

QUOTES = [
    ("GT-2026-1001", "alex.morgan@example.com", "morning-meeting", 32, 14,
     ["oat-milk", "seasonal-fruit"], "Quarterly team breakfast at the Northline studio, 9:00am setup.",
     ["enquiry"]),
    ("GT-2026-1002", "priya@meridian.co", "afternoon-tea", 48, 21,
     ["vegan-pastry", "table-florals"], "Launch afternoon in the Meridian reading room.",
     ["enquiry", "quoted"]),
    ("GT-2026-1003", "samuel.reed@example.org", "brunch-buffet", 65, 35,
     ["cold-brew", "vegan-pastry", "extra-barista"], "Annual partner brunch — two dietary requests noted.",
     ["enquiry", "quoted", "approved"]),
    ("GT-2026-1004", "alex.morgan@example.com", "full-day-conference", 90, 49,
     ["oat-milk", "cold-brew", "table-florals"], "Full-day customer summit with dedicated barista.",
     ["enquiry", "quoted", "approved", "in_progress", "completed"]),
]

STAGE_NOTES = {
    "enquiry": "Quotation request received.",
    "quoted": "Itemised quotation issued to the client.",
    "approved": "Client confirmed the quotation and menu.",
    "in_progress": "Service scheduled; prep and staffing assigned.",
    "completed": "Event service delivered and closed out.",
}


def seed_domain():
    count = 0
    packages = {}
    for code, name, desc, per_guest, setup, min_g, max_g, image in PACKAGES:
        pkg = Package.query.filter_by(code=code).first()
        if pkg is None:
            pkg = Package(code=code, name=name, description=desc, per_guest_cents=per_guest,
                          setup_cents=setup, min_guests=min_g, max_guests=max_g,
                          image=image, is_active=True)
            db.session.add(pkg)
            db.session.flush()
            count += 1
        packages[code] = pkg

    addons = {}
    for code, name, price, mode in ADDONS:
        addon = AddOn.query.filter_by(code=code).first()
        if addon is None:
            addon = AddOn(code=code, name=name, price_cents=price, pricing_mode=mode, is_active=True)
            db.session.add(addon)
            db.session.flush()
            count += 1
        addons[code] = addon

    customers = {}
    for name, email, phone, company in CUSTOMERS:
        cust = Customer.query.filter_by(email=email).first()
        if cust is None:
            cust = Customer(name=name, email=email, phone=phone, company=company)
            db.session.add(cust)
            db.session.flush()
            count += 1
        customers[email] = cust

    admin = User.query.filter_by(email="admin@minibuild.local").first()
    staff = User.query.filter_by(email="staff@minibuild.local").first()
    today = date.today()

    for code, email, pkg_code, guests, days_ahead, addon_codes, notes, stages in QUOTES:
        if Quote.query.filter_by(code=code).first():
            continue
        package = packages[pkg_code]
        chosen = [addons[c] for c in addon_codes]
        breakdown = build_breakdown(package, guests, chosen)
        quote = Quote(
            code=code,
            customer_id=customers[email].id,
            package_id=package.id,
            event_date=(today + timedelta(days=days_ahead)).isoformat(),
            guests=guests,
            notes=notes,
            stage=stages[-1],
            subtotal_cents=breakdown["subtotal_cents"],
            setup_cents=breakdown["setup_cents"],
            total_cents=breakdown["total_cents"],
        )
        db.session.add(quote)
        db.session.flush()
        for line in breakdown["lines"]:
            db.session.add(QuoteItem(
                quote_id=quote.id, addon_id=line["addon_id"], kind=line["kind"],
                label=line["label"], quantity=line["quantity"],
                unit_cents=line["unit_cents"], line_cents=line["line_cents"],
            ))
        for index, stage in enumerate(stages):
            actor = staff if (index % 2 == 0 and staff) else (admin or staff)
            db.session.add(StageLog(
                quote_id=quote.id,
                from_stage=stages[index - 1] if index else None,
                to_stage=stage,
                note=STAGE_NOTES[stage],
                changed_by=None if index == 0 else (actor.id if actor else None),
            ))
        count += 1
    return count
