"""Idempotent demo room, guest list and reservation seed for The Marble Room."""
from datetime import date, timedelta

from .domain_models import DEFAULT_DURATION, Customer, DiningTable, Reservation


def _add(obj):
    from .extensions import db
    db.session.add(obj)
    db.session.flush()


def seed_domain():
    """Populate 8 tables, 3 guests and 4 sample reservations. Safe to re-run."""
    count = 0

    tables = [
        (1, 2, "Window Gallery"),
        (2, 2, "Window Gallery"),
        (3, 4, "Window Gallery"),
        (4, 4, "Window Gallery"),
        (5, 4, "The Salon"),
        (6, 6, "The Salon"),
        (7, 6, "The Salon"),
        (8, 8, "The Salon"),
    ]
    table_map = {}
    for number, seats, zone in tables:
        table = DiningTable.query.filter_by(number=number).first()
        if table is None:
            table = DiningTable(number=number, seats=seats, zone=zone, is_active=True)
            _add(table)
            count += 1
        table_map[number] = table

    guests = [
        ("Eleanor Vance", "eleanor.vance@example.com", "(503) 555-0112", "Prefers the window gallery."),
        ("Marcus Chen", "marcus.chen@example.com", "(503) 555-0146", "Anniversary guests."),
        ("Priya Shah", "priya.shah@example.com", "(503) 555-0183", ""),
    ]
    customer_map = {}
    for name, email, phone, notes in guests:
        customer = Customer.query.filter_by(email=email).first()
        if customer is None:
            customer = Customer(name=name, email=email, phone=phone, notes=notes)
            _add(customer)
            count += 1
        customer_map[email] = customer

    today = date.today().isoformat()
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    samples = [
        ("MBR-1001", "eleanor.vance@example.com", 3, today, "18:00", 2, "confirmed", "Window table, if possible."),
        ("MBR-1002", "marcus.chen@example.com", 6, today, "20:00", 6, "confirmed", "Celebrating an anniversary."),
        ("MBR-1003", "priya.shah@example.com", 1, today, "19:00", 2, "cancelled", "Plans changed."),
        ("MBR-1004", "eleanor.vance@example.com", 2, tomorrow, "18:30", 2, "seated", "Early seating."),
    ]
    for code, email, table_number, day, start, party, status, notes in samples:
        if Reservation.query.filter_by(code=code).first() is None:
            _add(Reservation(
                code=code,
                customer_id=customer_map[email].id,
                table_id=table_map[table_number].id,
                reservation_date=day,
                start_time=start,
                duration_min=DEFAULT_DURATION,
                party_size=party,
                status=status,
                notes=notes,
            ))
            count += 1
    from .extensions import db
    db.session.commit()
    return count
