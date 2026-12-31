"""Solstice Roast Club catalogue, subscription, billing and admin API."""
import secrets
from datetime import date, timedelta

from flask import Blueprint

from .auth import current_user, login_required, roles_required
from .core_models import utcnow
from .domain_models import CoffeeProduct, Invoice, Order, Plan, Subscription
from .extensions import db
from .security import api_error, csv_response, json_body, validate

api_bp = Blueprint("api", __name__, url_prefix="/api")

ALLOWED_IMAGES = [
    "hero-espresso.jpg", "espresso-bar.jpg", "coffee-flatlay.jpg", "catering.jpg",
    "iced-latte.jpg", "event-hall.jpg", "coffee-cup.jpg", "coffee-roast.jpg",
    "pour-over.jpg", "cafe-interior.jpg", "coffee-beans.jpg", "workshop.jpg",
    "brunch-table.jpg", "cafe-bar.jpg", "pastry.jpg", "latte-art.jpg",
]
GRINDS = ["whole", "espresso", "filter"]
SUBSCRIPTION_STATUSES = ["active", "paused", "cancelled"]

PRODUCT_SCHEMA = {
    "name": {"required": True, "min_len": 2, "max_len": 120},
    "origin": {"required": True, "min_len": 2, "max_len": 120},
    "notes": {"required": True, "min_len": 5, "max_len": 300},
    "bag_size_g": {"required": True, "type": "int", "min": 100, "max": 5000},
    "price_cents": {"required": True, "type": "int", "min": 100, "max": 100000},
    "image": {"required": True, "allowed": ALLOWED_IMAGES},
    "is_active": {"type": "bool", "default": True},
    "sort_order": {"type": "int", "min": 0, "max": 999, "default": 0},
}
PLAN_SCHEMA = {
    "name": {"required": True, "min_len": 2, "max_len": 80},
    "cadence_days": {"required": True, "type": "int", "min": 1, "max": 180},
    "discount_percent": {"required": True, "type": "float", "min": 0, "max": 50},
    "description": {"required": True, "min_len": 5, "max_len": 240},
    "is_active": {"type": "bool", "default": True},
    "sort_order": {"type": "int", "min": 0, "max": 999, "default": 0},
}
SUBSCRIPTION_SCHEMA = {
    "product_id": {"required": True, "type": "int", "min": 1},
    "plan_id": {"required": True, "type": "int", "min": 1},
    "grind": {"required": True, "allowed": GRINDS},
    "quantity": {"type": "int", "min": 1, "max": 20, "default": 1},
}
PRICING_SCHEMA = {
    "product_id": {"required": True, "type": "int", "min": 1},
    "plan_id": {"required": True, "type": "int", "min": 1},
    "quantity": {"type": "int", "min": 1, "max": 20, "default": 1},
}


def compute_amount_cents(product, plan, quantity):
    """Server-authoritative price for one delivery, in cents."""
    return round(product.price_cents * quantity * (100 - plan.discount_percent) / 100)


def unique_code(model, field, prefix):
    for _ in range(12):
        candidate = f"{prefix}-{utcnow().year}-{secrets.token_hex(3).upper()}"
        if not db.session.query(model).filter(getattr(model, field) == candidate).first():
            return candidate
    raise RuntimeError("Could not allocate a unique reference code.")


def _require_product_and_plan(product_id, plan_id):
    product = db.session.get(CoffeeProduct, product_id)
    plan = db.session.get(Plan, plan_id)
    if not product or not product.is_active:
        return None, None, api_error(400, "invalid_product", "Choose an available coffee from the catalogue.",
                                     fields={"product_id": "This coffee is not available."})
    if not plan or not plan.is_active:
        return None, None, api_error(400, "invalid_plan", "Choose an available delivery cadence.",
                                     fields={"plan_id": "This plan is not available."})
    return product, plan, None


def _billing_periods(sub, plan):
    start = date.fromisoformat(sub.next_billing_date)
    end = start + timedelta(days=plan.cadence_days)
    return start.isoformat(), end.isoformat()


def _create_invoice_and_order(sub, amount_cents, period_start, period_end):
    invoice = Invoice(
        invoice_no=unique_code(Invoice, "invoice_no", "INV"),
        subscription_id=sub.id,
        amount_cents=amount_cents,
        period_start=period_start,
        period_end=period_end,
        status="paid",
    )
    db.session.add(invoice)
    db.session.flush()
    order = Order(
        order_no=unique_code(Order, "order_no", "ORD"),
        invoice_id=invoice.id,
        subscription_id=sub.id,
        user_id=sub.user_id,
        status="scheduled",
    )
    db.session.add(order)
    return invoice, order


def _next_billing_date(plan, start=None):
    return ((start or utcnow().date()) + timedelta(days=plan.cadence_days)).isoformat()


# ---- Public catalogue & pricing ----
@api_bp.get("/catalog")
def catalog():
    return {
        "products": [p.to_dict() for p in CoffeeProduct.query.filter_by(is_active=True)
                     .order_by(CoffeeProduct.sort_order, CoffeeProduct.id)],
        "plans": [p.to_dict() for p in Plan.query.filter_by(is_active=True)
                  .order_by(Plan.sort_order, Plan.id)],
        "images": ALLOWED_IMAGES,
    }


@api_bp.post("/pricing")
def pricing():
    data = validate(json_body(), PRICING_SCHEMA)
    product, plan, error = _require_product_and_plan(data["product_id"], data["plan_id"])
    if error:
        return error
    amount = compute_amount_cents(product, plan, data["quantity"])
    list_amount = product.price_cents * data["quantity"]
    return {
        "amount_cents": amount,
        "list_amount_cents": list_amount,
        "savings_cents": list_amount - amount,
        "discount_percent": plan.discount_percent,
        "cadence_days": plan.cadence_days,
        "period_start": utcnow().date().isoformat(),
        "period_end": _next_billing_date(plan),
    }


# ---- Member subscriptions ----
@api_bp.get("/subscriptions/me")
@login_required
def my_subscriptions():
    items = (Subscription.query.filter_by(user_id=current_user().id)
             .order_by(Subscription.started_at.desc(), Subscription.id.desc()).all())
    return {"subscriptions": [s.to_dict(detail=True) for s in items]}


@api_bp.post("/subscriptions")
@login_required
def create_subscription():
    data = validate(json_body(), SUBSCRIPTION_SCHEMA)
    product, plan, error = _require_product_and_plan(data["product_id"], data["plan_id"])
    if error:
        return error
    user = current_user()
    amount = compute_amount_cents(product, plan, data["quantity"])
    today = utcnow().date()
    next_date = _next_billing_date(plan, today)
    sub = Subscription(
        code=unique_code(Subscription, "code", "SOL"),
        user_id=user.id,
        product_id=product.id,
        plan_id=plan.id,
        grind=data["grind"],
        quantity=data["quantity"],
        status="active",
        started_at=utcnow(),
        next_billing_date=next_date,
        cancelled_at=None,
    )
    try:
        db.session.add(sub)
        db.session.flush()
        invoice, order = _create_invoice_and_order(sub, amount, today.isoformat(), next_date)
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
    return {"subscription": sub.to_dict(detail=True), "invoice": invoice.to_dict(),
            "order": order.to_dict(), "message": "Subscription confirmed. Your first invoice is paid and your order is scheduled."}, 201


@api_bp.patch("/subscriptions/<int:subscription_id>")
@login_required
def update_subscription(subscription_id):
    sub = db.session.get(Subscription, subscription_id)
    if not sub:
        return api_error(404, "not_found", "Subscription not found.")
    user = current_user()
    if sub.user_id != user.id and user.role not in ("admin", "staff"):
        return api_error(403, "forbidden", "You can only manage your own subscriptions.")
    data = validate(json_body(), {"status": {"required": True, "allowed": SUBSCRIPTION_STATUSES}})
    new_status = data["status"]
    if sub.status == "cancelled" and new_status != "cancelled":
        return api_error(409, "subscription_cancelled", "Cancelled subscriptions cannot be reactivated. Start a new plan instead.")
    sub.status = new_status
    sub.cancelled_at = utcnow() if new_status == "cancelled" else None
    db.session.commit()
    return {"subscription": sub.to_dict(detail=True),
            "message": f"Subscription {new_status}."}


# ---- Admin subscriptions & billing ----
@api_bp.get("/admin/subscriptions")
@roles_required("admin", "staff")
def admin_subscriptions():
    items = Subscription.query.order_by(Subscription.started_at.desc(), Subscription.id.desc()).all()
    return {"items": [s.to_dict(detail=True) for s in items]}


@api_bp.post("/admin/subscriptions/<int:subscription_id>/renew")
@roles_required("admin", "staff")
def renew_subscription(subscription_id):
    sub = db.session.get(Subscription, subscription_id)
    if not sub:
        return api_error(404, "not_found", "Subscription not found.")
    if sub.status == "cancelled":
        return api_error(409, "subscription_cancelled", "Cancelled subscriptions cannot be renewed.")
    amount = compute_amount_cents(sub.product, sub.plan, sub.quantity)
    period_start, period_end = _billing_periods(sub, sub.plan)
    try:
        sub.next_billing_date = period_end
        invoice, order = _create_invoice_and_order(sub, amount, period_start, period_end)
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
    return {"invoice": invoice.to_dict(), "order": order.to_dict(),
            "subscription": sub.to_dict(detail=True),
            "message": "Renewal billed and order scheduled."}, 201


@api_bp.get("/admin/invoices")
@roles_required("admin", "staff")
def admin_invoices():
    items = Invoice.query.order_by(Invoice.created_at.desc(), Invoice.id.desc()).all()
    payload = []
    for inv in items:
        data = inv.to_dict()
        sub = inv.subscription
        data["subscription_code"] = sub.code if sub else None
        data["subscription_status"] = sub.status if sub else None
        data["member"] = ({"id": sub.user.id, "name": sub.user.name, "email": sub.user.email}
                          if sub and sub.user else None)
        data["product_name"] = sub.product.name if sub and sub.product else None
        data["plan_name"] = sub.plan.name if sub and sub.plan else None
        payload.append(data)
    return {"items": payload}


@api_bp.get("/admin/invoices/export.csv")
@roles_required("admin", "staff")
def export_invoices_csv():
    items = Invoice.query.order_by(Invoice.created_at.desc(), Invoice.id.desc()).all()
    rows = []
    for inv in items:
        sub = inv.subscription
        rows.append([
            inv.invoice_no,
            sub.code if sub else "",
            sub.user.name if sub and sub.user else "",
            sub.user.email if sub and sub.user else "",
            sub.product.name if sub and sub.product else "",
            sub.plan.name if sub and sub.plan else "",
            inv.period_start,
            inv.period_end,
            f"{inv.amount_cents / 100:.2f}",
            inv.status,
        ])
    return csv_response(
        ["Invoice #", "Subscription", "Member", "Email", "Coffee", "Plan", "Period Start", "Period End", "Amount", "Status"],
        rows,
        "solstice-invoices.csv",
    )


# ---- Admin catalogue CRUD ----
@api_bp.get("/admin/products")
@roles_required("admin")
def admin_products():
    return {"items": [p.to_dict() for p in CoffeeProduct.query.order_by(CoffeeProduct.sort_order, CoffeeProduct.id)]}


@api_bp.post("/admin/products")
@api_bp.put("/admin/products/<int:item_id>")
@roles_required("admin")
def save_product(item_id=None):
    data = validate(json_body(), PRODUCT_SCHEMA)
    item = db.session.get(CoffeeProduct, item_id) if item_id else CoffeeProduct()
    if item_id and not item:
        return api_error(404, "not_found", "Coffee product not found.")
    existing = CoffeeProduct.query.filter_by(name=data["name"]).first()
    if existing and existing.id != (item_id or -1):
        return api_error(409, "duplicate_name", "A coffee with that name already exists.",
                         fields={"name": "Name must be unique."})
    for key, value in data.items():
        setattr(item, key, value)
    db.session.add(item)
    db.session.commit()
    return {"product": item.to_dict()}, (200 if item_id else 201)


@api_bp.delete("/admin/products/<int:item_id>")
@roles_required("admin")
def delete_product(item_id):
    item = db.session.get(CoffeeProduct, item_id)
    if not item:
        return api_error(404, "not_found", "Coffee product not found.")
    if Subscription.query.filter_by(product_id=item_id).first():
        return api_error(409, "in_use", "This coffee is used by a subscription. Deactivate it instead.")
    db.session.delete(item)
    db.session.commit()
    return {"ok": True}


@api_bp.get("/admin/plans")
@roles_required("admin")
def admin_plans():
    return {"items": [p.to_dict() for p in Plan.query.order_by(Plan.sort_order, Plan.id)]}


@api_bp.post("/admin/plans")
@api_bp.put("/admin/plans/<int:item_id>")
@roles_required("admin")
def save_plan(item_id=None):
    data = validate(json_body(), PLAN_SCHEMA)
    item = db.session.get(Plan, item_id) if item_id else Plan()
    if item_id and not item:
        return api_error(404, "not_found", "Plan not found.")
    existing = Plan.query.filter_by(name=data["name"]).first()
    if existing and existing.id != (item_id or -1):
        return api_error(409, "duplicate_name", "A plan with that name already exists.",
                         fields={"name": "Name must be unique."})
    for key, value in data.items():
        setattr(item, key, value)
    db.session.add(item)
    db.session.commit()
    return {"plan": item.to_dict()}, (200 if item_id else 201)


@api_bp.delete("/admin/plans/<int:item_id>")
@roles_required("admin")
def delete_plan(item_id):
    item = db.session.get(Plan, item_id)
    if not item:
        return api_error(404, "not_found", "Plan not found.")
    if Subscription.query.filter_by(plan_id=item_id).first():
        return api_error(409, "in_use", "This plan is used by a subscription. Deactivate it instead.")
    db.session.delete(item)
    db.session.commit()
    return {"ok": True}
