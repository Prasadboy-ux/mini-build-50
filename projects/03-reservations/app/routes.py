"""The Marble Room — public reservation API and dining-room management endpoints."""
from datetime import date, datetime

from flask import Blueprint, request
from sqlalchemy.exc import IntegrityError

from .auth import current_user, roles_required
from .domain_models import (
    ACTIVE_STATUSES,
    DEFAULT_DURATION,
    SERVICE_END,
    SERVICE_SLOTS,
    SERVICE_START,
    STATUSES,
    ZONES,
    Customer,
    DiningTable,
    Reservation,
    find_conflict,
    minutes_time,
    time_minutes,
)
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
CODE_PREFIX = "MBR-"

BOOKING_SCHEMA = {
    "guest_name": {"required": True, "type": "str", "min_len": 2, "max_len": 120},
    "email": {"required": True, "type": "email", "max_len": 255},
    "phone": {"type": "str", "max_len": 40, "default": ""},
    "reservation_date": {"required": True, "type": "date"},
    "start_time": {"required": True, "type": "str", "min_len": 5, "max_len": 5},
    "party_size": {"required": True, "type": "int", "min": 1, "max": 8},
    "table_id": {"required": True, "type": "int", "min": 1, "max": 999},
    "duration_min": {"type": "int", "min": 30, "max": 180, "default": DEFAULT_DURATION},
    "notes": {"type": "str", "max_len": 600, "default": ""},
}
TABLE_SCHEMA = {
    "number": {"required": True, "type": "int", "min": 1, "max": 99},
    "seats": {"required": True, "type": "int", "min": 1, "max": 20},
    "zone": {"required": True, "type": "str", "min_len": 2, "max_len": 40, "allowed": list(ZONES)},
    "is_active": {"type": "bool", "default": True},
}
CUSTOMER_SCHEMA = {
    "name": {"required": True, "type": "str", "min_len": 2, "max_len": 120},
    "email": {"required": True, "type": "email", "max_len": 255},
    "phone": {"type": "str", "max_len": 40, "default": ""},
    "notes": {"type": "str", "max_len": 1000, "default": ""},
}


def _today():
    return date.today().isoformat()


def _now_hhmm():
    return datetime.now().strftime("%H:%M")


def _validate_service_window(reservation_date, start_time, field_date="reservation_date", allow_past_date=False):
    errors = {}
    if reservation_date < _today() and not allow_past_date:
        errors[field_date] = "Choose today or a future date."
    start_min = time_minutes(start_time)
    if start_min is None or start_time < SERVICE_START or start_time > SERVICE_END:
        errors["start_time"] = f"Seatings are offered from {SERVICE_START} to {SERVICE_END}."
    elif not allow_past_date and reservation_date == _today() and start_time <= _now_hhmm():
        errors["start_time"] = "That seating time has already passed today. Choose a later time."
    if errors:
        raise ValidationError(fields=errors)


def _parse_query_date(raw, field="date", allow_past=False):
    if not raw:
        return _today()
    try:
        value = date.fromisoformat(raw.strip()).isoformat()
    except ValueError:
        raise ValidationError(fields={field: "Enter a valid YYYY-MM-DD date."})
    if not allow_past and value < _today():
        raise ValidationError(fields={field: "Choose today or a future date."})
    return value


def _next_code():
    codes = db.session.query(Reservation.code).filter(Reservation.code.like(f"{CODE_PREFIX}%")).all()
    numbers = [int(row[0][len(CODE_PREFIX):]) for row in codes if row[0][len(CODE_PREFIX):].isdigit()]
    return f"{CODE_PREFIX}{max(numbers, default=1000) + 1}"


def _conflict_message(conflict, table):
    end = minutes_time(time_minutes(conflict.start_time) + conflict.duration_min)
    return (f"Table {table.number:02d} is already reserved from {conflict.start_time} to {end} "
            f"({conflict.code}). Choose another table or seating time.")


@api_bp.get("/availability")
def availability():
    raw_time = request.args.get("time") or "18:30"
    raw_party = request.args.get("party") or "2"
    errors = {}
    try:
        day = _parse_query_date(request.args.get("date"))
    except ValidationError as exc:
        errors.update(exc.fields)
        day = _today()
    if time_minutes(raw_time) is None or raw_time < SERVICE_START or raw_time > SERVICE_END:
        errors["time"] = f"Seatings are offered from {SERVICE_START} to {SERVICE_END}."
    try:
        party = int(raw_party)
        if not 1 <= party <= 8:
            raise ValueError
    except (TypeError, ValueError):
        errors["party"] = "Party size must be between 1 and 8."
        party = 2
    if errors:
        raise ValidationError(fields=errors)

    duration = DEFAULT_DURATION
    now_hhmm = _now_hhmm()
    past_slots = [slot for slot in SERVICE_SLOTS if day == _today() and slot <= now_hhmm]
    tables = []
    viewer = current_user()
    include_pii = bool(viewer and viewer.role in ("admin", "staff"))
    for table in DiningTable.query.order_by(DiningTable.number).all():
        conflict = find_conflict(table.id, day, raw_time, duration) if table.is_active else None
        if not table.is_active:
            reason = "This table is temporarily out of service."
            available = False
        elif table.seats < party:
            reason = f"Seats {table.seats} — needs {party}."
            available = False
        elif conflict is not None:
            end = minutes_time(time_minutes(conflict.start_time) + conflict.duration_min)
            reason = f"Reserved {conflict.start_time}–{end}"
            available = False
        elif day == _today() and raw_time <= now_hhmm:
            reason = "That seating time has already passed today."
            available = False
        else:
            reason = None
            available = True
        tables.append({
            **table.to_dict(),
            "available": available,
            "reason": reason,
            "booking": conflict.to_dict(include_pii=include_pii) if conflict else None,
        })

    bookings = Reservation.query.filter_by(reservation_date=day).order_by(
        Reservation.start_time, Reservation.table_id
    ).all()
    return {
        "date": day,
        "time": raw_time,
        "party_size": party,
        "duration_min": duration,
        "service": {
            "open": SERVICE_START,
            "last_seating": SERVICE_END,
            "slots": list(SERVICE_SLOTS),
            "past_slots": past_slots,
            "duration_min": duration,
        },
        "zones": list(ZONES),
        "tables": tables,
        "available_tables": [t for t in tables if t["available"]],
        "bookings": [b.to_dict(include_pii=include_pii) for b in bookings],
    }


@api_bp.post("/reservations")
@rate_limit(15, 60, "reservations")
def create_reservation():
    raw = dict(json_body())
    for alias, canonical in (("date", "reservation_date"), ("party", "party_size"),
                             ("name", "guest_name"), ("guest", "guest_name")):
        if canonical not in raw and alias in raw:
            raw[canonical] = raw[alias]
    if "table_id" not in raw and "table_number" in raw:
        try:
            table = DiningTable.query.filter_by(number=int(raw["table_number"])).first()
        except (TypeError, ValueError):
            table = None
        if table is None:
            raise ValidationError(fields={"table_id": "Select an available table."})
        raw["table_id"] = table.id

    data = validate(raw, BOOKING_SCHEMA)
    _validate_service_window(data["reservation_date"], data["start_time"])

    table = db.session.get(DiningTable, data["table_id"])
    if table is None or not table.is_active:
        raise ValidationError(fields={"table_id": "Select an active dining table."})
    if table.seats < data["party_size"]:
        raise ValidationError(fields={
            "table_id": f"Table {table.number:02d} seats {table.seats} — not enough for {data['party_size']} guests."
        })
    conflict = find_conflict(table.id, data["reservation_date"], data["start_time"], data["duration_min"])
    if conflict is not None:
        return api_error(409, "booking_conflict", _conflict_message(conflict, table),
                         fields={"table_id": "This table is booked at that time."})

    customer = Customer.query.filter_by(email=data["email"]).first()
    if customer is None:
        customer = Customer(name=data["guest_name"], email=data["email"], phone=data["phone"])
        db.session.add(customer)
    else:
        customer.name = data["guest_name"]
        if data["phone"]:
            customer.phone = data["phone"]
    db.session.flush()

    for _ in range(4):
        reservation = Reservation(
            code=_next_code(),
            customer_id=customer.id,
            table_id=table.id,
            reservation_date=data["reservation_date"],
            start_time=data["start_time"],
            duration_min=data["duration_min"],
            party_size=data["party_size"],
            status="confirmed",
            notes=data["notes"],
        )
        db.session.add(reservation)
        try:
            db.session.commit()
            break
        except IntegrityError:
            db.session.rollback()
            customer = db.session.get(Customer, customer.id)
            table = db.session.get(DiningTable, table.id)
    else:
        return api_error(409, "booking_conflict", "Could not allocate a booking code. Please try again.")

    return {
        "message": f"Reservation {reservation.code} is confirmed for {data['reservation_date']} at {data['start_time']}.",
        "reservation": reservation.to_dict(),
        "table": table.to_dict(),
    }, 201


@api_bp.get("/reservations/lookup")
def lookup_reservation():
    raw = validate({
        "code": request.args.get("code", ""),
        "email": request.args.get("email", ""),
    }, {
        "code": {"required": True, "type": "str", "min_len": 4, "max_len": 24},
        "email": {"required": True, "type": "email", "max_len": 255},
    })
    reservation = Reservation.query.filter_by(code=raw["code"].upper()).first()
    if reservation is None or reservation.customer.email.lower() != raw["email"]:
        return api_error(404, "not_found", "No reservation matches that code and email.")
    return {"reservation": reservation.to_dict(), "table": reservation.table.to_dict()}


@api_bp.post("/reservations/<code>/cancel")
def cancel_reservation(code):
    body = request.get_json(silent=True)
    raw = body if isinstance(body, dict) else dict(request.args)
    data = validate(raw, {"email": {"required": True, "type": "email", "max_len": 255}})
    reservation = Reservation.query.filter_by(code=code.strip().upper()).first()
    if reservation is None or reservation.customer.email.lower() != data["email"]:
        return api_error(404, "not_found", "No reservation matches that code and email.")
    if reservation.status == "cancelled":
        return api_error(409, "already_cancelled", "This reservation has already been cancelled.")
    reservation.status = "cancelled"
    db.session.commit()
    return {"message": f"Reservation {reservation.code} has been cancelled.",
            "reservation": reservation.to_dict()}


# ---- Admin / staff management ----

@api_bp.get("/admin/reservations")
@roles_required("admin", "staff")
def admin_reservations():
    raw = request.args.get("date")
    day = _parse_query_date(raw, allow_past=True) if raw else None
    query = Reservation.query
    if day:
        query = query.filter_by(reservation_date=day)
    items = query.order_by(Reservation.reservation_date, Reservation.start_time, Reservation.table_id).all()
    return {"date": day, "items": [r.to_dict() for r in items]}


@api_bp.get("/admin/reservations/export.csv")
@roles_required("admin", "staff")
def export_reservations_csv():
    raw = request.args.get("date")
    day = _parse_query_date(raw, allow_past=True) if raw else None
    query = Reservation.query
    if day:
        query = query.filter_by(reservation_date=day)
    items = query.order_by(Reservation.reservation_date, Reservation.start_time, Reservation.table_id).all()
    rows = [
        [
            r.code,
            r.reservation_date,
            r.start_time,
            r.party_size,
            f"Table {r.table.number:02d}" if r.table else "",
            r.table.zone if r.table else "",
            r.customer.name if r.customer else "",
            r.customer.email if r.customer else "",
            r.status,
            r.notes,
        ]
        for r in items
    ]
    return csv_response(
        ["Code", "Date", "Start Time", "Party Size", "Table", "Zone", "Guest", "Email", "Status", "Notes"],
        rows,
        f"marble-room-reservations-{day or 'all'}.csv",
    )


@api_bp.patch("/admin/reservations/<int:reservation_id>")
@roles_required("admin", "staff")
def admin_update_reservation(reservation_id):
    data = validate(json_body(), {"status": {"required": True, "allowed": list(STATUSES)}})
    reservation = db.session.get(Reservation, reservation_id)
    if reservation is None:
        return api_error(404, "not_found", "Reservation not found.")
    if data["status"] in ACTIVE_STATUSES:
        conflict = find_conflict(reservation.table_id, reservation.reservation_date,
                                 reservation.start_time, reservation.duration_min,
                                 exclude_id=reservation.id)
        if conflict is not None:
            return api_error(409, "booking_conflict",
                             f"Cannot set this reservation to {data['status']}: it overlaps {conflict.code} "
                             f"on Table {reservation.table.number:02d} at {conflict.start_time}.")
    reservation.status = data["status"]
    db.session.commit()
    return {"reservation": reservation.to_dict()}


@api_bp.get("/admin/tables")
@roles_required("admin", "staff")
def admin_tables():
    return {"items": [t.to_dict() for t in DiningTable.query.order_by(DiningTable.number).all()]}


@api_bp.post("/admin/tables")
@roles_required("admin")
def admin_create_table():
    data = validate(json_body(), TABLE_SCHEMA)
    if DiningTable.query.filter_by(number=data["number"]).first():
        return api_error(409, "number_taken", "A table with that number already exists.",
                         fields={"number": "Table number must be unique."})
    table = DiningTable(**data)
    db.session.add(table)
    db.session.commit()
    return {"table": table.to_dict()}, 201


@api_bp.patch("/admin/tables/<int:table_id>")
@api_bp.put("/admin/tables/<int:table_id>")
@roles_required("admin")
def admin_update_table(table_id):
    table = db.session.get(DiningTable, table_id)
    if table is None:
        return api_error(404, "not_found", "Table not found.")
    payload = {**table.to_dict(), **json_body()}
    data = validate(payload, TABLE_SCHEMA)
    if DiningTable.query.filter(DiningTable.number == data["number"], DiningTable.id != table_id).first():
        return api_error(409, "number_taken", "A table with that number already exists.",
                         fields={"number": "Table number must be unique."})
    for key, value in data.items():
        setattr(table, key, value)
    db.session.commit()
    return {"table": table.to_dict()}


@api_bp.delete("/admin/tables/<int:table_id>")
@roles_required("admin")
def admin_delete_table(table_id):
    table = db.session.get(DiningTable, table_id)
    if table is None:
        return api_error(404, "not_found", "Table not found.")
    active = Reservation.query.filter(
        Reservation.table_id == table_id, Reservation.status.in_(ACTIVE_STATUSES)
    ).first()
    if active is not None:
        return api_error(409, "table_in_use", "This table has active reservations and cannot be deleted.")
    db.session.delete(table)
    db.session.commit()
    return {"ok": True}


@api_bp.get("/admin/customers")
@roles_required("admin", "staff")
def admin_customers():
    return {"items": [c.to_dict() for c in Customer.query.order_by(Customer.created_at.desc(), Customer.id.desc()).all()]}


@api_bp.post("/admin/customers")
@roles_required("admin")
def admin_create_customer():
    data = validate(json_body(), CUSTOMER_SCHEMA)
    if Customer.query.filter_by(email=data["email"]).first():
        return api_error(409, "email_taken", "A guest with that email already exists.",
                         fields={"email": "Email must be unique."})
    customer = Customer(**data)
    db.session.add(customer)
    db.session.commit()
    return {"customer": customer.to_dict()}, 201


@api_bp.patch("/admin/customers/<int:customer_id>")
@api_bp.put("/admin/customers/<int:customer_id>")
@roles_required("admin")
def admin_update_customer(customer_id):
    customer = db.session.get(Customer, customer_id)
    if customer is None:
        return api_error(404, "not_found", "Guest record not found.")
    payload = {**customer.to_dict(), **json_body()}
    data = validate(payload, CUSTOMER_SCHEMA)
    if Customer.query.filter(Customer.email == data["email"], Customer.id != customer_id).first():
        return api_error(409, "email_taken", "A guest with that email already exists.",
                         fields={"email": "Email must be unique."})
    for key, value in data.items():
        setattr(customer, key, value)
    db.session.commit()
    return {"customer": customer.to_dict()}


@api_bp.delete("/admin/customers/<int:customer_id>")
@roles_required("admin")
def admin_delete_customer(customer_id):
    customer = db.session.get(Customer, customer_id)
    if customer is None:
        return api_error(404, "not_found", "Guest record not found.")
    active = Reservation.query.filter(
        Reservation.customer_id == customer_id, Reservation.status.in_(ACTIVE_STATUSES)
    ).first()
    if active is not None:
        return api_error(409, "customer_in_use", "This guest has active reservations and cannot be deleted.")
    db.session.delete(customer)
    db.session.commit()
    return {"ok": True}
