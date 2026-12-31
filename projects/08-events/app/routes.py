"""Atelier Pour — public workshop calendar, seat registrations and admin roster API."""
import re
import secrets
import threading
from datetime import date

from flask import Blueprint, request
from sqlalchemy import text

from .auth import roles_required
from .domain_models import Event, Registration
from .extensions import db
from .security import (
    ValidationError,
    api_error,
    csv_response,
    json_body,
    rate_limit,
    validate,
)

api_bp = Blueprint("api", __name__, url_prefix="/api")

ALLOWED_IMAGES = {"hero-espresso.jpg", "espresso-bar.jpg", "coffee-flatlay.jpg", "catering.jpg",
                  "iced-latte.jpg", "event-hall.jpg", "coffee-cup.jpg", "coffee-roast.jpg",
                  "pour-over.jpg", "cafe-interior.jpg", "coffee-beans.jpg", "workshop.jpg",
                  "brunch-table.jpg", "cafe-bar.jpg", "pastry.jpg", "latte-art.jpg"}
TIME_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
_CAPACITY_LOCK = threading.Lock()

EVENT_SCHEMA = {
    "code": {"required": True, "type": "str", "min_len": 2, "max_len": 32},
    "title": {"required": True, "type": "str", "min_len": 2, "max_len": 160},
    "category": {"required": True, "type": "str", "min_len": 2, "max_len": 60},
    "description": {"required": True, "type": "str", "min_len": 10, "max_len": 2000},
    "event_date": {"required": True, "type": "date"},
    "start_time": {"required": True, "type": "str", "min_len": 5, "max_len": 5},
    "duration_min": {"required": True, "type": "int", "min": 15, "max": 600},
    "capacity": {"required": True, "type": "int", "min": 1, "max": 100},
    "price_cents": {"required": True, "type": "int", "min": 0, "max": 100000},
    "image": {"required": True, "type": "str", "max_len": 120, "default": "workshop.jpg"},
    "is_published": {"type": "bool", "default": True},
}
REGISTRATION_SCHEMA = {
    "event_id": {"required": True, "type": "int", "min": 1},
    "name": {"required": True, "type": "str", "min_len": 2, "max_len": 120},
    "email": {"required": True, "type": "email", "max_len": 255},
    "seats": {"required": True, "type": "int", "min": 1, "max": 4},
    "dietary_notes": {"type": "str", "max_len": 500, "default": ""},
    "phone": {"type": "str", "max_len": 40, "default": ""},
}
CANCEL_SCHEMA = {
    "email": {"required": True, "type": "email", "max_len": 255},
}
ATTENDANCE_SCHEMA = {
    "attended": {"required": True, "type": "bool"},
}


def _new_registration_code():
    for _ in range(20):
        code = "AP-" + "".join(secrets.choice(CODE_ALPHABET) for _ in range(6))
        if not Registration.query.filter_by(code=code).first():
            return code
    raise RuntimeError("Unable to allocate a unique registration code.")


def _check_event_fields(data):
    errors = {}
    if not TIME_RE.match(data["start_time"]):
        errors["start_time"] = "Use 24-hour HH:MM (for example 10:30)."
    if data["image"] not in ALLOWED_IMAGES:
        errors["image"] = "Choose one of the available local photographs."
    if errors:
        raise ValidationError(fields=errors)


# ---- Public calendar & registration ----

@api_bp.get("/events")
def public_events():
    events = (Event.query.filter_by(is_published=True)
              .order_by(Event.event_date, Event.start_time, Event.id).all())
    categories = sorted({e.category for e in events})
    return {"events": [e.to_dict() for e in events], "categories": categories}


@api_bp.post("/registrations")
@rate_limit(15, 60, "event_register")
def create_registration():
    data = validate(json_body(), REGISTRATION_SCHEMA)
    # Serialize the capacity check and insert under a SQLite write lock.
    _CAPACITY_LOCK.acquire()
    try:
        db.session.execute(text("BEGIN IMMEDIATE"))
        event = db.session.get(Event, data["event_id"])
        if not event:
            db.session.rollback()
            return api_error(404, "not_found", "Workshop not found.")
        if not event.is_published:
            db.session.rollback()
            return api_error(409, "event_unavailable", "This workshop is not open for registration.")
        if event.event_date < date.today().isoformat():
            db.session.rollback()
            return api_error(409, "event_past", "This workshop has already taken place.")
        remaining = event.remaining_seats
        if data["seats"] > remaining:
            db.session.rollback()
            return api_error(409, "capacity_exceeded",
                             f"Only {remaining} seat{'s' if remaining != 1 else ''} remain for this workshop.",
                             fields={"seats": f"Only {remaining} seat{'s' if remaining != 1 else ''} available."})
        registration = Registration(
            code=_new_registration_code(),
            event_id=event.id,
            name=data["name"],
            email=data["email"],
            seats=data["seats"],
            dietary_notes=data["dietary_notes"],
            phone=data["phone"],
            status="confirmed",
            attended=False,
        )
        db.session.add(registration)
        db.session.commit()
        return {"registration": registration.to_dict(include_event=True),
                "event": event.to_dict()}, 201
    except Exception:
        db.session.rollback()
        raise
    finally:
        _CAPACITY_LOCK.release()


@api_bp.get("/registrations/<code>")
@rate_limit(25, 60, "event_lookup")
def lookup_registration(code):
    email = (request.args.get("email") or "").strip().lower()
    if not email:
        return api_error(400, "validation_error", "Enter the email used for this booking.",
                         fields={"email": "Email is required to look up a booking."})
    registration = Registration.query.filter_by(code=code.upper()).first()
    if not registration or registration.email.lower() != email:
        return api_error(404, "not_found", "No booking found for that code and email.")
    return {"registration": registration.to_dict(include_event=True),
            "event": registration.event.to_dict() if registration.event else None}


@api_bp.post("/registrations/<code>/cancel")
@rate_limit(15, 60, "event_cancel")
def cancel_registration(code):
    data = validate(json_body(), CANCEL_SCHEMA)
    with _CAPACITY_LOCK:
        try:
            db.session.execute(text("BEGIN IMMEDIATE"))
            registration = Registration.query.filter_by(code=code.upper()).first()
            if not registration or registration.email.lower() != data["email"]:
                db.session.rollback()
                return api_error(404, "not_found", "No booking found for that code and email.")
            if registration.status == "cancelled":
                db.session.rollback()
                return api_error(409, "already_cancelled", "This booking has already been cancelled.")
            registration.status = "cancelled"
            registration.attended = False
            db.session.commit()
            return {"registration": registration.to_dict(include_event=True),
                    "event": registration.event.to_dict() if registration.event else None,
                    "message": "Booking cancelled. Seats have been released."}
        except Exception:
            db.session.rollback()
            raise


# ---- Admin events & participant rosters ----

@api_bp.get("/admin/events")
@roles_required("admin", "staff")
def admin_events():
    events = Event.query.order_by(Event.event_date, Event.start_time, Event.id).all()
    return {"events": [e.to_dict() for e in events]}


@api_bp.post("/admin/events")
@api_bp.put("/admin/events/<int:event_id>")
@roles_required("admin")
def save_event(event_id=None):
    data = validate(json_body(), EVENT_SCHEMA)
    _check_event_fields(data)
    event = db.session.get(Event, event_id) if event_id else None
    if event_id and not event:
        return api_error(404, "not_found", "Workshop not found.")
    duplicate = Event.query.filter(Event.code == data["code"], Event.id != event_id).first()
    if duplicate:
        return api_error(409, "duplicate_code", "A workshop with that code already exists.",
                         fields={"code": "Code must be unique."})
    if event and data["capacity"] < event.seats_taken:
        return api_error(409, "capacity_below_bookings",
                         f"Capacity cannot be lower than the {event.seats_taken} confirmed seats.",
                         fields={"capacity": "Too small for existing bookings."})
    if event:
        for key, value in data.items():
            setattr(event, key, value)
    else:
        event = Event(**data)
    db.session.add(event)
    db.session.commit()
    return {"event": event.to_dict()}, (200 if event_id else 201)


@api_bp.delete("/admin/events/<int:event_id>")
@roles_required("admin")
def delete_event(event_id):
    event = db.session.get(Event, event_id)
    if not event:
        return api_error(404, "not_found", "Workshop not found.")
    if Registration.query.filter_by(event_id=event.id).first():
        return api_error(409, "has_registrations", "Cannot delete a workshop with booking history.")
    db.session.delete(event)
    db.session.commit()
    return {"ok": True}


@api_bp.get("/admin/registrations")
@roles_required("admin", "staff")
def admin_registrations():
    event_id = request.args.get("event_id")
    query = Registration.query
    if event_id:
        try:
            eid = int(event_id)
        except ValueError:
            return api_error(400, "validation_error", "Invalid event_id.",
                             fields={"event_id": "Must be a whole number."})
        if not db.session.get(Event, eid):
            return api_error(404, "not_found", "Workshop not found.")
        query = query.filter(Registration.event_id == eid)
    items = query.order_by(Registration.created_at.desc(), Registration.id.desc()).all()
    return {"registrations": [r.to_dict(include_event=True) for r in items]}


@api_bp.get("/admin/registrations/export.csv")
@roles_required("admin", "staff")
def export_registrations_csv():
    items = Registration.query.order_by(Registration.created_at.desc(), Registration.id.desc()).all()
    rows = [
        [
            r.code,
            r.event.code if r.event else "",
            r.event.title if r.event else "",
            r.event.event_date if r.event else "",
            r.name,
            r.email,
            r.seats,
            r.status,
            "yes" if r.attended else "no",
            r.dietary_notes,
        ]
        for r in items
    ]
    return csv_response(
        ["Ticket Code", "Workshop Code", "Workshop", "Date", "Participant", "Email", "Seats", "Status", "Attended", "Dietary Notes"],
        rows,
        "atelier-pour-roster.csv",
    )


@api_bp.patch("/admin/registrations/<int:registration_id>/attendance")
@roles_required("admin", "staff")
def update_attendance(registration_id):
    data = validate(json_body(), ATTENDANCE_SCHEMA)
    registration = db.session.get(Registration, registration_id)
    if not registration:
        return api_error(404, "not_found", "Registration not found.")
    if registration.status != "confirmed":
        return api_error(409, "registration_cancelled", "Cancelled bookings cannot be checked in.")
    registration.attended = data["attended"]
    db.session.commit()
    return {"registration": registration.to_dict(include_event=True)}
