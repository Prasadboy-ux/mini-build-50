"""Grand Table Catering — public quotation API and administrative workflow endpoints."""
from flask import Blueprint, request

from .auth import current_user, roles_required
from .domain_models import (
    ALLOWED_IMAGES,
    STAGES,
    AddOn,
    Customer,
    Package,
    Quote,
    QuoteItem,
    StageLog,
)
from .extensions import db
from .quoting import (
    allowed_transitions,
    build_breakdown,
    make_quote_code,
    parse_quote_request,
)
from .security import (
    ValidationError,
    api_error,
    csv_response,
    json_body,
    rate_limit,
    validate,
)

api_bp = Blueprint("api", __name__, url_prefix="/api")

CUSTOMER_SCHEMA = {
    "name": {"required": True, "type": "str", "min_len": 2, "max_len": 120},
    "email": {"required": True, "type": "email", "max_len": 255},
    "phone": {"max_len": 40, "default": ""},
    "company": {"max_len": 120, "default": ""},
}
PACKAGE_SCHEMA = {
    "code": {"required": True, "type": "str", "min_len": 2, "max_len": 40},
    "name": {"required": True, "type": "str", "min_len": 2, "max_len": 120},
    "description": {"max_len": 2000, "default": ""},
    "per_guest_cents": {"required": True, "type": "int", "min": 1, "max": 1000000},
    "setup_cents": {"type": "int", "min": 0, "max": 1000000, "default": 0},
    "min_guests": {"type": "int", "min": 10, "max": 200, "default": 10},
    "max_guests": {"type": "int", "min": 10, "max": 200, "default": 200},
    "image": {"max_len": 120, "default": None},
    "is_active": {"type": "bool", "default": True},
}
ADDON_SCHEMA = {
    "code": {"required": True, "type": "str", "min_len": 2, "max_len": 40},
    "name": {"required": True, "type": "str", "min_len": 2, "max_len": 120},
    "price_cents": {"required": True, "type": "int", "min": 0, "max": 1000000},
    "pricing_mode": {"required": True, "allowed": ["flat", "per_guest"], "default": "per_guest"},
    "is_active": {"type": "bool", "default": True},
}


def check_image(value):
    if value and value not in ALLOWED_IMAGES:
        raise ValidationError(fields={"image": "Choose one of the available local photographs."})


# ---- Public catalogue & quotations ----

@api_bp.get("/catalogue")
def catalogue():
    return {
        "packages": [p.to_dict() for p in Package.query.filter_by(is_active=True).order_by(Package.per_guest_cents)],
        "addons": [a.to_dict() for a in AddOn.query.filter_by(is_active=True).order_by(AddOn.id)],
    }


@api_bp.post("/quotes/calculate")
def calculate_quote():
    """Return an authoritative itemized breakdown without persisting anything."""
    data = json_body()
    cleaned, package, addons = parse_quote_request(data)
    breakdown = build_breakdown(package, cleaned["guests"], addons)
    breakdown["event_date"] = cleaned["event_date"]
    breakdown["addon_codes"] = [a.code for a in addons]
    return breakdown


@api_bp.post("/quotes")
def create_quote():
    """Create a quotation request, recomputing all prices on the server."""
    data = json_body()
    cleaned, package, addons = parse_quote_request(data)

    errors = {}
    raw_customer = data.get("customer")
    if not isinstance(raw_customer, dict):
        errors["customer"] = "Provide the contact details for this quotation."
        customer_data = {}
    else:
        try:
            customer_data = validate(raw_customer, CUSTOMER_SCHEMA)
        except ValidationError as exc:
            customer_data = {}
            errors.update(exc.fields)
    try:
        extra = validate(data, {"notes": {"max_len": 2000, "default": ""}})
    except ValidationError as exc:
        extra = {"notes": ""}
        errors.update(exc.fields)
    if errors:
        raise ValidationError(fields=errors)

    breakdown = build_breakdown(package, cleaned["guests"], addons)
    customer = Customer.query.filter_by(email=customer_data["email"]).first()
    if customer is None:
        customer = Customer(**customer_data)
        db.session.add(customer)
        db.session.flush()
    else:
        customer.name = customer_data["name"]
        if customer_data["phone"]:
            customer.phone = customer_data["phone"]
        if customer_data["company"]:
            customer.company = customer_data["company"]

    quote = Quote(
        code=make_quote_code(),
        customer_id=customer.id,
        package_id=package.id,
        event_date=cleaned["event_date"],
        guests=cleaned["guests"],
        notes=extra["notes"],
        stage="enquiry",
        subtotal_cents=breakdown["subtotal_cents"],
        setup_cents=breakdown["setup_cents"],
        total_cents=breakdown["total_cents"],
    )
    db.session.add(quote)
    db.session.flush()
    for line in breakdown["lines"]:
        db.session.add(QuoteItem(
            quote_id=quote.id,
            addon_id=line["addon_id"],
            kind=line["kind"],
            label=line["label"],
            quantity=line["quantity"],
            unit_cents=line["unit_cents"],
            line_cents=line["line_cents"],
        ))
    db.session.add(StageLog(quote_id=quote.id, from_stage=None, to_stage="enquiry",
                            note="Quotation request received.", changed_by=current_user().id if current_user() else None))
    db.session.commit()
    return {
        "message": "Your quotation request has been recorded.",
        "quote": quote.to_dict(include_details=True),
    }, 201


@api_bp.get("/quotes/<code>")
@rate_limit(30, 60, "quote_track")
def track_quote(code):
    quote = Quote.query.filter_by(code=code).first()
    if quote is None:
        return api_error(404, "not_found", "No quotation found with that code.")
    user = current_user()
    include_pii = bool(user and user.role in ("admin", "staff"))
    return {"quote": quote.to_dict(include_details=True, include_pii=include_pii)}


# ---- Admin: staged workflow ----

@api_bp.get("/admin/quotes")
@roles_required("admin", "staff")
def admin_quotes():
    query = Quote.query
    stage = request.args.get("stage", "").strip()
    if stage:
        if stage not in STAGES:
            return api_error(400, "validation_error", "Unknown stage filter.", fields={"stage": "Select a valid stage."})
        query = query.filter_by(stage=stage)
    items = query.order_by(Quote.updated_at.desc(), Quote.id.desc()).all()
    return {"items": [q.to_dict(include_details=True) for q in items], "stages": list(STAGES)}


@api_bp.get("/admin/quotes/export.csv")
@roles_required("admin", "staff")
def export_quotes_csv():
    items = Quote.query.order_by(Quote.updated_at.desc(), Quote.id.desc()).all()
    rows = [
        [
            q.code,
            q.event_date,
            q.guests,
            q.package.name if q.package else "",
            q.customer.name if q.customer else "",
            q.customer.email if q.customer else "",
            q.customer.company if q.customer else "",
            q.stage,
            f"{q.subtotal_cents / 100:.2f}",
            f"{q.setup_cents / 100:.2f}",
            f"{q.total_cents / 100:.2f}",
        ]
        for q in items
    ]
    return csv_response(
        ["Quote Code", "Event Date", "Guests", "Package", "Client", "Email", "Company", "Stage", "Subtotal", "Setup", "Total"],
        rows,
        "grand-table-quotes.csv",
    )


@api_bp.get("/admin/quotes/<int:quote_id>")
@roles_required("admin", "staff")
def admin_quote_detail(quote_id):
    quote = db.session.get(Quote, quote_id)
    if quote is None:
        return api_error(404, "not_found", "Quotation not found.")
    return {"quote": quote.to_dict(include_details=True)}


@api_bp.patch("/admin/quotes/<int:quote_id>/stage")
@roles_required("admin", "staff")
def advance_quote_stage(quote_id):
    quote = db.session.get(Quote, quote_id)
    if quote is None:
        return api_error(404, "not_found", "Quotation not found.")
    data = validate(json_body(), {
        "to_stage": {"required": True, "allowed": list(STAGES)},
        "note": {"max_len": 1000, "default": ""},
    })
    target = data["to_stage"]
    if target not in allowed_transitions(quote.stage):
        current_label = quote.stage.replace("_", " ")
        return api_error(400, "invalid_transition",
                         f"A quotation in '{current_label}' cannot move to '{target.replace('_', ' ')}'.",
                         fields={"to_stage": "Choose an allowed next stage."})
    log = StageLog(
        quote_id=quote.id,
        from_stage=quote.stage,
        to_stage=target,
        note=data["note"],
        changed_by=current_user().id,
    )
    quote.stage = target
    db.session.add(log)
    db.session.commit()
    return {"quote": quote.to_dict(include_details=True), "stage_log": log.to_dict()}


# ---- Admin: customers ----

@api_bp.get("/admin/customers")
@roles_required("admin", "staff")
def admin_customers():
    return {"items": [c.to_dict() for c in Customer.query.order_by(Customer.created_at.desc(), Customer.id.desc())]}


@api_bp.post("/admin/customers")
@roles_required("admin", "staff")
def create_customer():
    data = validate(json_body(), CUSTOMER_SCHEMA)
    if Customer.query.filter_by(email=data["email"]).first():
        return api_error(409, "email_taken", "A customer with that email already exists.",
                         fields={"email": "This email is already registered."})
    customer = Customer(**data)
    db.session.add(customer)
    db.session.commit()
    return {"customer": customer.to_dict()}, 201


@api_bp.patch("/admin/customers/<int:customer_id>")
@roles_required("admin", "staff")
def update_customer(customer_id):
    customer = db.session.get(Customer, customer_id)
    if customer is None:
        return api_error(404, "not_found", "Customer not found.")
    merged = {c.name: getattr(customer, c.name) for c in Customer.__table__.columns if c.name != "created_at"}
    merged.update(json_body())
    data = validate(merged, CUSTOMER_SCHEMA)
    if Customer.query.filter(Customer.email == data["email"], Customer.id != customer_id).first():
        return api_error(409, "email_taken", "A customer with that email already exists.",
                         fields={"email": "This email belongs to another customer."})
    for key in ("name", "email", "phone", "company"):
        setattr(customer, key, data[key])
    db.session.commit()
    return {"customer": customer.to_dict()}


# ---- Admin: packages ----

@api_bp.get("/admin/packages")
@roles_required("admin")
def admin_packages():
    return {"items": [p.to_dict() for p in Package.query.order_by(Package.per_guest_cents)]}


@api_bp.post("/admin/packages")
@api_bp.put("/admin/packages/<int:item_id>")
@api_bp.patch("/admin/packages/<int:item_id>")
@roles_required("admin")
def save_package(item_id=None):
    data = json_body()
    if item_id:
        package = db.session.get(Package, item_id)
        if package is None:
            return api_error(404, "not_found", "Package not found.")
        merged = {c.name: getattr(package, c.name) for c in Package.__table__.columns}
        merged.update(data)
        data = merged
    else:
        package = Package()
    cleaned = validate(data, PACKAGE_SCHEMA)
    check_image(cleaned.get("image"))
    if cleaned["min_guests"] > cleaned["max_guests"]:
        raise ValidationError(fields={"min_guests": "Minimum guests cannot exceed maximum guests."})
    existing = Package.query.filter_by(code=cleaned["code"]).first()
    if existing and existing.id != (item_id or 0):
        return api_error(409, "duplicate_code", "A package with that code already exists.",
                         fields={"code": "Code must be unique."})
    for key, value in cleaned.items():
        setattr(package, key, value)
    db.session.add(package)
    db.session.commit()
    return {"package": package.to_dict()}, (200 if item_id else 201)


@api_bp.delete("/admin/packages/<int:item_id>")
@roles_required("admin")
def delete_package(item_id):
    package = db.session.get(Package, item_id)
    if package is None:
        return api_error(404, "not_found", "Package not found.")
    if Quote.query.filter_by(package_id=item_id).first():
        return api_error(409, "in_use", "This package appears on saved quotations; deactivate it instead.")
    db.session.delete(package)
    db.session.commit()
    return {"ok": True}


# ---- Admin: add-ons ----

@api_bp.get("/admin/addons")
@roles_required("admin")
def admin_addons():
    return {"items": [a.to_dict() for a in AddOn.query.order_by(AddOn.id)]}


@api_bp.post("/admin/addons")
@api_bp.put("/admin/addons/<int:item_id>")
@api_bp.patch("/admin/addons/<int:item_id>")
@roles_required("admin")
def save_addon(item_id=None):
    data = json_body()
    if item_id:
        addon = db.session.get(AddOn, item_id)
        if addon is None:
            return api_error(404, "not_found", "Add-on not found.")
        merged = {c.name: getattr(addon, c.name) for c in AddOn.__table__.columns}
        merged.update(data)
        data = merged
    else:
        addon = AddOn()
    cleaned = validate(data, ADDON_SCHEMA)
    existing = AddOn.query.filter_by(code=cleaned["code"]).first()
    if existing and existing.id != (item_id or 0):
        return api_error(409, "duplicate_code", "An add-on with that code already exists.",
                         fields={"code": "Code must be unique."})
    for key, value in cleaned.items():
        setattr(addon, key, value)
    db.session.add(addon)
    db.session.commit()
    return {"addon": addon.to_dict()}, (200 if item_id else 201)


@api_bp.delete("/admin/addons/<int:item_id>")
@roles_required("admin")
def delete_addon(item_id):
    addon = db.session.get(AddOn, item_id)
    if addon is None:
        return api_error(404, "not_found", "Add-on not found.")
    QuoteItem.query.filter_by(addon_id=item_id).update({QuoteItem.addon_id: None}, synchronize_session=False)
    db.session.delete(addon)
    db.session.commit()
    return {"ok": True}
