"""Verde Kitchen & Coffee — public catalog/ordering API and admin workspace API."""
import re

from flask import Blueprint
from sqlalchemy.exc import IntegrityError

from .auth import current_user, roles_required
from .domain_models import (
    ORDER_STATUSES,
    Category,
    ModifierGroup,
    ModifierOption,
    Order,
    OrderItem,
    OrderItemModifier,
    Product,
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

ALLOWED_IMAGES = {
    "hero-espresso.jpg", "espresso-bar.jpg", "coffee-flatlay.jpg", "catering.jpg",
    "iced-latte.jpg", "event-hall.jpg", "coffee-cup.jpg", "coffee-roast.jpg",
    "pour-over.jpg", "cafe-interior.jpg", "coffee-beans.jpg", "workshop.jpg",
    "brunch-table.jpg", "cafe-bar.jpg", "pastry.jpg", "latte-art.jpg",
}
TAX_PERCENT = 85  # 8.5% expressed as 85/1000
CODE_RE = re.compile(r"^VER-(\d+)$")

CATEGORY_SCHEMA = {
    "name": {"required": True, "min_len": 2, "max_len": 80},
    "description": {"max_len": 300, "default": ""},
    "sort_order": {"type": "int", "min": 0, "max": 999, "default": 0},
}
PRODUCT_SCHEMA = {
    "category_id": {"required": True, "type": "int", "min": 1},
    "name": {"required": True, "min_len": 2, "max_len": 120},
    "description": {"required": True, "min_len": 5, "max_len": 600},
    "price_cents": {"required": True, "type": "int", "min": 1, "max": 100000},
    "image": {"max_len": 120, "default": "coffee-cup.jpg"},
    "is_available": {"type": "bool", "default": True},
    "sort_order": {"type": "int", "min": 0, "max": 999, "default": 0},
}
GROUP_SCHEMA = {
    "product_id": {"required": True, "type": "int", "min": 1},
    "name": {"required": True, "min_len": 2, "max_len": 80},
    "required": {"type": "bool", "default": False},
    "max_select": {"type": "int", "min": 1, "max": 10, "default": 1},
    "sort_order": {"type": "int", "min": 0, "max": 999, "default": 0},
}
OPTION_SCHEMA = {
    "group_id": {"required": True, "type": "int", "min": 1},
    "name": {"required": True, "min_len": 2, "max_len": 80},
    "price_cents": {"type": "int", "min": 0, "max": 10000, "default": 0},
    "sort_order": {"type": "int", "min": 0, "max": 999, "default": 0},
}
CHECKOUT_SCHEMA = {
    "customer_name": {"required": True, "min_len": 2, "max_len": 120},
    "customer_email": {"required": True, "type": "email", "max_len": 255},
    "notes": {"max_len": 1000, "default": ""},
}
STATUS_SCHEMA = {"status": {"required": True, "allowed": ORDER_STATUSES}}


def check_image(data, fields):
    if data.get("image") not in ALLOWED_IMAGES:
        fields["image"] = "Choose one of the available local photographs."


def compute_tax(subtotal_cents):
    """8.5% tax, rounded half-up to the nearest cent using integer arithmetic."""
    return (subtotal_cents * TAX_PERCENT + 500) // 1000


def next_order_code():
    numbers = [int(m.group(1)) for code in db.session.query(Order.code).all()
               if (m := CODE_RE.match(code[0] or ""))]
    return f"VER-{max(numbers, default=1000) + 1}"


def catalog_payload(include_unavailable=False):
    categories = Category.query.order_by(Category.sort_order, Category.id).all()
    products = Product.query.order_by(Product.sort_order, Product.id).all()
    if not include_unavailable:
        products = [p for p in products if p.is_available]
    return {
        "categories": [c.to_dict() for c in categories],
        "products": [p.to_dict() for p in products],
        "tax_rate": 0.085,
    }


# ---------- Public catalog ----------

@api_bp.get("/catalog")
def public_catalog():
    return catalog_payload(include_unavailable=False)


# ---------- Public checkout & tracking ----------

@api_bp.post("/orders")
@rate_limit(15, 60, "orders")
def create_order():
    payload = json_body()
    try:
        data = validate(payload, CHECKOUT_SCHEMA)
        errors = {}
    except ValidationError as exc:
        data = {}
        errors = dict(exc.fields)
    raw_items = payload.get("items")
    if not isinstance(raw_items, list) or not (1 <= len(raw_items) <= 50):
        errors["items"] = "Add between 1 and 50 items to your order."
    if errors:
        raise ValidationError(fields=errors)

    prepared = []
    for index, entry in enumerate(raw_items):
        label = f"items[{index}]"
        if not isinstance(entry, dict):
            raise ValidationError(fields={label: "Each item must be an object."})
        try:
            item = validate(entry, {
                "product_id": {"required": True, "type": "int", "min": 1},
                "quantity": {"required": True, "type": "int", "min": 1, "max": 50},
            })
        except ValidationError as exc:
            raise ValidationError(fields={f"{label}.{k}": v for k, v in exc.fields.items()})

        product = db.session.get(Product, item["product_id"])
        if not product or not product.is_available:
            raise ValidationError(fields={label: "This dish is not currently available."})

        raw_options = entry.get("modifier_option_ids")
        if raw_options is None:
            raw_options = entry.get("modifiers", [])
        if not isinstance(raw_options, list) or len(raw_options) > 30:
            raise ValidationError(fields={label: "Invalid modifier selection."})
        option_ids = []
        for option_id in raw_options:
            if isinstance(option_id, bool) or not isinstance(option_id, int):
                raise ValidationError(fields={label: "Modifier selections must be option IDs."})
            if option_id in option_ids:
                raise ValidationError(fields={label: "Duplicate modifier selection."})
            option_ids.append(option_id)

        groups = product.modifier_groups
        known_options = {opt.id: (group, opt) for group in groups for opt in group.options}
        unknown = set(option_ids) - set(known_options)
        if unknown:
            raise ValidationError(fields={label: "One or more selected modifiers do not belong to this dish."})

        selected = []
        for group in groups:
            chosen = [known_options[oid][1] for oid in option_ids if oid in {o.id for o in group.options}]
            if group.required and not chosen:
                raise ValidationError(fields={label: f"Choose an option for {group.name}."})
            if len(chosen) > group.max_select:
                raise ValidationError(fields={label: f"Choose at most {group.max_select} option(s) for {group.name}."})
            selected.extend(chosen)

        unit_price = product.price_cents + sum(opt.price_cents for opt in selected)
        prepared.append({
            "product_id": product.id,
            "product_name": product.name,
            "unit_price_cents": unit_price,
            "quantity": item["quantity"],
            "options": selected,
        })

    subtotal = sum(p["unit_price_cents"] * p["quantity"] for p in prepared)
    tax = compute_tax(subtotal)
    total = subtotal + tax

    for attempt in range(8):
        try:
            order = Order(
                code=next_order_code(), customer_name=data["customer_name"],
                customer_email=data["customer_email"], status="new",
                subtotal_cents=subtotal, tax_cents=tax, total_cents=total,
                notes=data["notes"],
            )
            db.session.add(order)
            db.session.flush()
            for entry in prepared:
                order_item = OrderItem(
                    order_id=order.id, product_id=entry["product_id"],
                    product_name=entry["product_name"],
                    unit_price_cents=entry["unit_price_cents"],
                    quantity=entry["quantity"],
                )
                db.session.add(order_item)
                db.session.flush()
                for opt in entry["options"]:
                    db.session.add(OrderItemModifier(
                        order_item_id=order_item.id, option_id=opt.id,
                        name=opt.name, price_cents=opt.price_cents,
                    ))
            db.session.commit()
            return {"message": "Order placed. Your tracking code is ready.", "order": order.to_dict()}, 201
        except IntegrityError:
            db.session.rollback()
            if attempt == 7:
                return api_error(409, "order_conflict", "Could not create an order code. Please retry.")
    return api_error(409, "order_conflict", "Could not create an order code. Please retry.")


@api_bp.get("/orders/<code>")
@rate_limit(30, 60, "order_track")
def track_order(code):
    order = Order.query.filter_by(code=(code or "").strip().upper()).first()
    if not order:
        return api_error(404, "not_found", "No order found with that tracking code.")
    user = current_user()
    include_pii = bool(user and (user.role in ("admin", "staff") or user.email == order.customer_email))
    return {"order": order.to_dict(include_pii=include_pii)}


# ---------- Admin / staff orders ----------

@api_bp.get("/admin/orders")
@roles_required("admin", "staff")
def admin_orders():
    orders = Order.query.order_by(Order.created_at.desc(), Order.id.desc()).all()
    return {"items": [o.to_dict() for o in orders], "statuses": ORDER_STATUSES}


@api_bp.get("/admin/orders/export.csv")
@roles_required("admin", "staff")
def export_orders_csv():
    orders = Order.query.order_by(Order.created_at.desc(), Order.id.desc()).all()
    rows = [
        [
            o.code,
            o.created_at.isoformat() + "Z",
            o.customer_name,
            o.customer_email,
            o.status,
            f"{o.subtotal_cents / 100:.2f}",
            f"{o.tax_cents / 100:.2f}",
            f"{o.total_cents / 100:.2f}",
            o.notes,
        ]
        for o in orders
    ]
    return csv_response(
        ["Order Code", "Created UTC", "Customer", "Email", "Status", "Subtotal", "Tax", "Total", "Notes"],
        rows,
        "verde-orders.csv",
    )


@api_bp.patch("/admin/orders/<int:order_id>")
@roles_required("admin", "staff")
def update_order_status(order_id):
    order = db.session.get(Order, order_id)
    if not order:
        return api_error(404, "not_found", "Order not found.")
    data = validate(json_body(), STATUS_SCHEMA)
    order.status = data["status"]
    db.session.commit()
    return {"order": order.to_dict()}


# ---------- Admin catalog overview ----------

@api_bp.get("/admin/catalog")
@roles_required("admin", "staff")
def admin_catalog():
    return catalog_payload(include_unavailable=True)


# ---------- Admin categories ----------

@api_bp.post("/admin/categories")
@api_bp.put("/admin/categories/<int:item_id>")
@roles_required("admin")
def save_category(item_id=None):
    data = validate(json_body(), CATEGORY_SCHEMA)
    existing = Category.query.filter(db.func.lower(Category.name) == data["name"].lower()).first()
    if existing and (item_id is None or existing.id != item_id):
        return api_error(409, "duplicate_name", "A category with that name already exists.",
                         fields={"name": "Category names must be unique."})
    category = db.session.get(Category, item_id) if item_id else Category()
    if item_id and not category:
        return api_error(404, "not_found", "Category not found.")
    for key, value in data.items():
        setattr(category, key, value)
    db.session.add(category)
    db.session.commit()
    return {"category": category.to_dict()}, (200 if item_id else 201)


@api_bp.delete("/admin/categories/<int:item_id>")
@roles_required("admin")
def delete_category(item_id):
    category = db.session.get(Category, item_id)
    if not category:
        return api_error(404, "not_found", "Category not found.")
    if Product.query.filter_by(category_id=item_id).first():
        return api_error(409, "category_in_use", "Move or delete the products in this category first.")
    db.session.delete(category)
    db.session.commit()
    return {"ok": True}


# ---------- Admin products ----------

@api_bp.post("/admin/products")
@api_bp.put("/admin/products/<int:item_id>")
@roles_required("admin")
def save_product(item_id=None):
    data = validate(json_body(), PRODUCT_SCHEMA)
    fields = {}
    check_image(data, fields)
    if not db.session.get(Category, data["category_id"]):
        fields["category_id"] = "Select an existing category."
    if fields:
        raise ValidationError(fields=fields)
    product = db.session.get(Product, item_id) if item_id else Product()
    if item_id and not product:
        return api_error(404, "not_found", "Product not found.")
    for key, value in data.items():
        setattr(product, key, value)
    db.session.add(product)
    db.session.commit()
    return {"product": product.to_dict()}, (200 if item_id else 201)


@api_bp.delete("/admin/products/<int:item_id>")
@roles_required("admin")
def delete_product(item_id):
    product = db.session.get(Product, item_id)
    if not product:
        return api_error(404, "not_found", "Product not found.")
    db.session.delete(product)
    db.session.commit()
    return {"ok": True}


# ---------- Admin modifier groups & options ----------

@api_bp.get("/admin/modifiers")
@roles_required("admin", "staff")
def admin_modifiers():
    groups = ModifierGroup.query.order_by(ModifierGroup.product_id, ModifierGroup.sort_order, ModifierGroup.id).all()
    return {"items": [g.to_dict() for g in groups]}


@api_bp.post("/admin/modifiers/groups")
@api_bp.put("/admin/modifiers/groups/<int:item_id>")
@roles_required("admin")
def save_modifier_group(item_id=None):
    data = validate(json_body(), GROUP_SCHEMA)
    fields = {}
    if not db.session.get(Product, data["product_id"]):
        fields["product_id"] = "Select an existing product."
    if fields:
        raise ValidationError(fields=fields)
    group = db.session.get(ModifierGroup, item_id) if item_id else ModifierGroup()
    if item_id and not group:
        return api_error(404, "not_found", "Modifier group not found.")
    for key, value in data.items():
        setattr(group, key, value)
    db.session.add(group)
    db.session.commit()
    return {"group": group.to_dict()}, (200 if item_id else 201)


@api_bp.delete("/admin/modifiers/groups/<int:item_id>")
@roles_required("admin")
def delete_modifier_group(item_id):
    group = db.session.get(ModifierGroup, item_id)
    if not group:
        return api_error(404, "not_found", "Modifier group not found.")
    db.session.delete(group)
    db.session.commit()
    return {"ok": True}


@api_bp.post("/admin/modifiers/options")
@api_bp.put("/admin/modifiers/options/<int:item_id>")
@roles_required("admin")
def save_modifier_option(item_id=None):
    data = validate(json_body(), OPTION_SCHEMA)
    fields = {}
    if not db.session.get(ModifierGroup, data["group_id"]):
        fields["group_id"] = "Select an existing modifier group."
    if fields:
        raise ValidationError(fields=fields)
    option = db.session.get(ModifierOption, item_id) if item_id else ModifierOption()
    if item_id and not option:
        return api_error(404, "not_found", "Modifier option not found.")
    for key, value in data.items():
        setattr(option, key, value)
    db.session.add(option)
    db.session.commit()
    return {"option": option.to_dict()}, (200 if item_id else 201)


@api_bp.delete("/admin/modifiers/options/<int:item_id>")
@roles_required("admin")
def delete_modifier_option(item_id):
    option = db.session.get(ModifierOption, item_id)
    if not option:
        return api_error(404, "not_found", "Modifier option not found.")
    db.session.delete(option)
    db.session.commit()
    return {"ok": True}
