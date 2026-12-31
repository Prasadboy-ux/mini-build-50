"""Authoritative quotation calculation and request validation."""
import secrets
from datetime import date

from .domain_models import STAGE_TRANSITIONS, AddOn, Package, Quote
from .security import ValidationError, validate

QUOTE_REQUEST_SCHEMA = {
    "package_code": {"required": True, "type": "str", "min_len": 2, "max_len": 40},
    "guests": {"required": True, "type": "int", "min": 10, "max": 200},
    "event_date": {"required": True, "type": "date"},
}


def parse_quote_request(data):
    """Validate a public quote request and resolve active domain records."""
    errors = {}
    addon_codes = data.get("addon_codes", []) if isinstance(data, dict) else []
    if addon_codes is None or addon_codes == "":
        addon_codes = []
    if not isinstance(addon_codes, list) or not all(isinstance(c, str) for c in addon_codes):
        errors["addon_codes"] = "Provide a list of add-on codes."
        addon_codes = []

    try:
        cleaned = validate(data, QUOTE_REQUEST_SCHEMA)
    except ValidationError as exc:
        cleaned = {}
        errors.update(exc.fields)

    package = None
    if "package_code" in cleaned:
        package = Package.query.filter_by(code=cleaned["package_code"], is_active=True).first()
        if package is None:
            errors["package_code"] = "Choose one of our available packages."

    if package is not None and "guests" in cleaned:
        guests = cleaned["guests"]
        if not (package.min_guests <= guests <= package.max_guests):
            errors["guests"] = (f"{package.name} serves {package.min_guests}–{package.max_guests} guests. "
                                f"Choose a guest count in that range.")

    if "event_date" in cleaned and date.fromisoformat(cleaned["event_date"]) < date.today():
        errors["event_date"] = "Choose today or a future date for the event."

    addons = []
    seen = set()
    for raw_code in addon_codes:
        code = raw_code.strip()
        if not code:
            continue
        addon = AddOn.query.filter_by(code=code, is_active=True).first()
        if addon is None:
            errors["addon_codes"] = f"Add-on '{code}' is not available."
            break
        if addon.id not in seen:
            seen.add(addon.id)
            addons.append(addon)

    if errors:
        raise ValidationError(fields=errors)
    return cleaned, package, addons


def build_breakdown(package, guests, addons):
    """Compute every line and total from database records — never from client figures."""
    base_cents = package.per_guest_cents * guests
    lines = [{
        "kind": "package",
        "addon_id": None,
        "addon_code": None,
        "label": f"{package.name} · {guests} guests × ${package.per_guest_cents / 100:.2f}",
        "quantity": guests,
        "unit_cents": package.per_guest_cents,
        "line_cents": base_cents,
    }]
    subtotal_cents = base_cents
    for addon in addons:
        quantity = guests if addon.pricing_mode == "per_guest" else 1
        line_cents = addon.price_cents * quantity
        subtotal_cents += line_cents
        lines.append({
            "kind": "addon",
            "addon_id": addon.id,
            "addon_code": addon.code,
            "label": (f"{addon.name} · {guests} guests × ${addon.price_cents / 100:.2f}"
                      if addon.pricing_mode == "per_guest" else f"{addon.name} · flat fee"),
            "quantity": quantity,
            "unit_cents": addon.price_cents,
            "line_cents": line_cents,
        })
    setup_cents = package.setup_cents
    lines.append({
        "kind": "setup",
        "addon_id": None,
        "addon_code": None,
        "label": "Delivery & service setup",
        "quantity": 1,
        "unit_cents": setup_cents,
        "line_cents": setup_cents,
    })
    total_cents = subtotal_cents + setup_cents
    return {
        "package_code": package.code,
        "package_name": package.name,
        "event_date": None,
        "guests": guests,
        "lines": lines,
        "subtotal_cents": subtotal_cents,
        "setup_cents": setup_cents,
        "total_cents": total_cents,
        "per_guest_cents": round(total_cents / guests),
    }


def make_quote_code():
    year = date.today().year
    for _ in range(20):
        code = f"GT-{year}-{secrets.token_hex(3).upper()}"
        if Quote.query.filter_by(code=code).first() is None:
            return code
    raise RuntimeError("Could not generate a unique quotation code.")


def allowed_transitions(stage):
    return list(STAGE_TRANSITIONS.get(stage, ()))
