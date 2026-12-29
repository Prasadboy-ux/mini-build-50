"""Atelier Pour — workshop events and seat registrations."""
from sqlalchemy import func

from .core_models import utcnow
from .extensions import db


class Event(db.Model):
    __tablename__ = "events"

    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(32), unique=True, nullable=False, index=True)
    title = db.Column(db.String(160), nullable=False)
    category = db.Column(db.String(60), nullable=False)
    description = db.Column(db.Text, nullable=False)
    event_date = db.Column(db.String(10), nullable=False)  # YYYY-MM-DD
    start_time = db.Column(db.String(5), nullable=False)   # HH:MM
    duration_min = db.Column(db.Integer, nullable=False)
    capacity = db.Column(db.Integer, nullable=False)
    price_cents = db.Column(db.Integer, nullable=False)
    image = db.Column(db.String(120), nullable=False)
    is_published = db.Column(db.Boolean, nullable=False, default=True)

    registrations = db.relationship("Registration", back_populates="event", cascade="all, delete-orphan")

    @property
    def seats_taken(self):
        return (db.session.query(func.coalesce(func.sum(Registration.seats), 0))
                .filter(Registration.event_id == self.id, Registration.status == "confirmed")
                .scalar() or 0)

    @property
    def remaining_seats(self):
        return max(0, self.capacity - self.seats_taken)

    def to_dict(self, include_counts=True):
        data = {c.name: getattr(self, c.name) for c in self.__table__.columns}
        if include_counts:
            data["seats_taken"] = self.seats_taken
            data["remaining_seats"] = self.remaining_seats
            data["is_full"] = data["remaining_seats"] == 0
        return data


class Registration(db.Model):
    __tablename__ = "registrations"

    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(32), unique=True, nullable=False, index=True)
    event_id = db.Column(db.Integer, db.ForeignKey("events.id"), nullable=False, index=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(255), nullable=False)
    seats = db.Column(db.Integer, nullable=False)
    dietary_notes = db.Column(db.String(500), nullable=False, default="")
    phone = db.Column(db.String(40), nullable=False, default="")
    status = db.Column(db.String(20), nullable=False, default="confirmed")
    attended = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    event = db.relationship("Event", back_populates="registrations")

    def to_dict(self, include_event=False):
        data = {c.name: getattr(self, c.name).isoformat() + "Z" if c.name == "created_at" else getattr(self, c.name)
                for c in self.__table__.columns}
        if include_event and self.event:
            data["event_title"] = self.event.title
            data["event_code"] = self.event.code
            data["event_date"] = self.event.event_date
            data["event_start_time"] = self.event.start_time
            data["event_category"] = self.event.category
        return data
