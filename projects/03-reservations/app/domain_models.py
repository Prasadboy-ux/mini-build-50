"""The Marble Room — dining tables, guest records and table reservations."""
import re

from .core_models import utcnow
from .extensions import db

SERVICE_START = "17:00"
SERVICE_END = "21:00"
DEFAULT_DURATION = 90
SERVICE_SLOTS = ("17:00", "17:30", "18:00", "18:30", "19:00", "19:30", "20:00", "20:30", "21:00")
STATUSES = ("confirmed", "seated", "completed", "cancelled")
ACTIVE_STATUSES = ("confirmed", "seated")
HHMM_RE = re.compile(r"^([01]\d|2[0-3]):([0-5]\d)$")
ZONES = ("Window Gallery", "The Salon")


def time_minutes(value):
    """Convert an HH:MM string to minutes after midnight, or None if invalid."""
    if not isinstance(value, str) or not HHMM_RE.match(value):
        return None
    hours, minutes = value.split(":")
    return int(hours) * 60 + int(minutes)


def minutes_time(total):
    return f"{total // 60:02d}:{total % 60:02d}"


def windows_overlap(start_a, duration_a, start_b, duration_b):
    a0, b0 = time_minutes(start_a), time_minutes(start_b)
    if a0 is None or b0 is None:
        return False
    return a0 < b0 + duration_b and b0 < a0 + duration_a


def find_conflict(table_id, reservation_date, start_time, duration_min, exclude_id=None):
    """Return the first active reservation overlapping this table/date/window."""
    query = Reservation.query.filter(
        Reservation.table_id == table_id,
        Reservation.reservation_date == reservation_date,
        Reservation.status.in_(ACTIVE_STATUSES),
    )
    if exclude_id is not None:
        query = query.filter(Reservation.id != exclude_id)
    for existing in query.all():
        if windows_overlap(start_time, duration_min, existing.start_time, existing.duration_min):
            return existing
    return None


class DiningTable(db.Model):
    __tablename__ = "dining_tables"

    id = db.Column(db.Integer, primary_key=True)
    number = db.Column(db.Integer, unique=True, nullable=False)
    seats = db.Column(db.Integer, nullable=False)
    zone = db.Column(db.String(40), nullable=False)
    is_active = db.Column(db.Boolean, nullable=False, default=True)

    reservations = db.relationship("Reservation", back_populates="table", cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "number": self.number,
            "label": f"Table {self.number:02d}",
            "seats": self.seats,
            "zone": self.zone,
            "is_active": self.is_active,
        }


class Customer(db.Model):
    __tablename__ = "customers"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    phone = db.Column(db.String(40), nullable=False, default="")
    notes = db.Column(db.Text, nullable=False, default="")
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    reservations = db.relationship("Reservation", back_populates="customer", cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "phone": self.phone,
            "notes": self.notes,
            "created_at": self.created_at.isoformat() + "Z",
        }


class Reservation(db.Model):
    __tablename__ = "reservations"

    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(24), unique=True, nullable=False, index=True)
    customer_id = db.Column(db.Integer, db.ForeignKey("customers.id"), nullable=False, index=True)
    table_id = db.Column(db.Integer, db.ForeignKey("dining_tables.id"), nullable=False, index=True)
    reservation_date = db.Column(db.String(10), nullable=False, index=True)
    start_time = db.Column(db.String(5), nullable=False)
    duration_min = db.Column(db.Integer, nullable=False, default=DEFAULT_DURATION)
    party_size = db.Column(db.Integer, nullable=False)
    status = db.Column(db.String(16), nullable=False, default="confirmed", index=True)
    notes = db.Column(db.Text, nullable=False, default="")
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    customer = db.relationship("Customer", back_populates="reservations", lazy="joined")
    table = db.relationship("DiningTable", back_populates="reservations", lazy="joined")

    def to_dict(self, include_pii=True):
        end = time_minutes(self.start_time)
        end_time = minutes_time(end + self.duration_min) if end is not None else None
        return {
            "id": self.id,
            "code": self.code,
            "customer_id": self.customer_id if include_pii else None,
            "customer_name": (self.customer.name if self.customer else None) if include_pii else "Reserved guest",
            "customer_email": (self.customer.email if self.customer else None) if include_pii else None,
            "customer_phone": (self.customer.phone if self.customer else None) if include_pii else None,
            "table_id": self.table_id,
            "table_number": self.table.number if self.table else None,
            "table_label": f"Table {self.table.number:02d}" if self.table else None,
            "zone": self.table.zone if self.table else None,
            "seats": self.table.seats if self.table else None,
            "reservation_date": self.reservation_date,
            "start_time": self.start_time,
            "end_time": end_time,
            "duration_min": self.duration_min,
            "party_size": self.party_size,
            "status": self.status,
            "notes": self.notes if include_pii else "",
            "created_at": self.created_at.isoformat() + "Z",
        }
