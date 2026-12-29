"""Idempotent demo seed data for Atelier Pour."""
from datetime import date, timedelta

from .domain_models import Event, Registration


def seed_domain():
    today = date.today()
    workshops = [
        ("AP-101", "The Pour-Over Masterclass", "Brewing",
         "Dial in ratio, grind and pour geometry across three single origins. Brew four cups and take home a recipe card.",
         3, "10:00", 150, 10, 4800, "pour-over.jpg"),
        ("AP-102", "Latte Art Lab", "Barista",
         "From microfoam texture to rosettas and tulips, with one-on-one feedback at a dedicated espresso station.",
         5, "14:00", 120, 8, 5500, "latte-art.jpg"),
        ("AP-103", "Origin Cupping & Tasting", "Tasting",
         "A guided sensory flight of five washed and natural lots, using the SCA cupping protocol and tasting notes.",
         8, "18:30", 90, 14, 3800, "workshop.jpg"),
        ("AP-104", "Espresso Calibration", "Barista",
         "Pressure profiling, dose and yield experiments on a dual-boiler machine for repeatable shots at home.",
         11, "09:30", 120, 6, 6200, "espresso-bar.jpg"),
        ("AP-105", "Bread & Butter Morning", "Bakery",
         "Shape and bake cultured butter croissants from 72-hour dough, then sit down to breakfast together.",
         14, "08:30", 150, 12, 5200, "pastry.jpg"),
        ("AP-106", "Cold Brew Studio", "Brewing",
         "Build cold brews, flash-brewed concentrates and seasonal syrups, then bottle your own creation to take home.",
         18, "16:00", 90, 10, 4200, "iced-latte.jpg"),
    ]
    by_code = {}
    count = 0
    for code, title, category, description, offset, start, duration, capacity, price, image in workshops:
        event = Event.query.filter_by(code=code).first()
        if event is None:
            event = Event(code=code, title=title, category=category, description=description,
                          event_date=(today + timedelta(days=offset)).isoformat(),
                          start_time=start, duration_min=duration, capacity=capacity,
                          price_cents=price, image=image, is_published=True)
            db_add(event)
            count += 1
        by_code[code] = event

    bookings = [
        ("AP-TK-2001", "AP-101", "Maya Chen", "maya@example.com", 2, "No dairy, please", "confirmed", True),
        ("AP-TK-2002", "AP-101", "Theo Brooks", "theo@example.com", 3, "", "confirmed", False),
        ("AP-TK-2003", "AP-102", "Priya Nair", "priya@example.com", 4, "Vegetarian", "confirmed", False),
        ("AP-TK-2004", "AP-103", "Samir Haddad", "samir@example.com", 2, "", "cancelled", False),
        ("AP-TK-2005", "AP-104", "Lena Ortiz", "lena@example.com", 2, "", "confirmed", False),
    ]
    for code, event_code, name, email, seats, notes, status, attended in bookings:
        if not Registration.query.filter_by(code=code).first():
            db_add(Registration(code=code, event_id=by_code[event_code].id, name=name, email=email,
                                seats=seats, dietary_notes=notes, phone="", status=status,
                                attended=attended))
            count += 1
    return count


def db_add(obj):
    from .extensions import db
    db.session.add(obj)
