"""Mill & Stock — inventory, supplier, stock ledger and purchase order API."""
import csv
import io
from datetime import date

from flask import Blueprint, Response, request

from .auth import current_user, roles_required
from .domain_models import Ingredient, Purchase, PurchaseItem, StockMovement, Supplier
from .extensions import db
from .security import ValidationError, api_error, csv_safe, json_body, validate

api_bp = Blueprint("api", __name__, url_prefix="/api")

SUPPLIER_SCHEMA = {
    "name": {"required": True, "type": "str", "min_len": 2, "max_len": 120},
    "contact": {"type": "str", "max_len": 120, "default": ""},
    "email": {"type": "email", "max_len": 255, "default": ""},
    "lead_days": {"type": "int", "min": 0, "max": 365, "default": 3},
    "is_active": {"type": "bool", "default": True},
}
INGREDIENT_SCHEMA = {
    "sku": {"required": True, "type": "str", "min_len": 2, "max_len": 32},
    "name": {"required": True, "type": "str", "min_len": 2, "max_len": 120},
    "category": {"required": True, "type": "str", "min_len": 2, "max_len": 40},
    "unit": {"required": True, "type": "str", "min_len": 1, "max_len": 24},
    "current_qty": {"type": "float", "min": 0, "max": 1000000, "default": 0.0},
    "par_level": {"type": "float", "min": 0, "max": 1000000, "default": 0.0},
    "unit_cost_cents": {"type": "int", "min": 0, "max": 100000000, "default": 0},
    "supplier_id": {"type": "int", "min": 1},
    "is_active": {"type": "bool", "default": True},
}
MOVEMENT_SCHEMA = {
    "ingredient_id": {"required": True, "type": "int", "min": 1},
    "kind": {"required": True, "allowed": ["in", "out", "adjust"]},
    "quantity": {"required": True, "type": "float", "min": -1000000, "max": 1000000},
    "reason": {"type": "str", "max_len": 200, "default": ""},
    "reference": {"type": "str", "max_len": 80, "default": ""},
}
PURCHASE_SCHEMA = {
    "po_number": {"required": True, "type": "str", "min_len": 2, "max_len": 40},
    "supplier_id": {"required": True, "type": "int", "min": 1},
    "ordered_date": {"type": "date", "default": None},
    "status": {"allowed": ["ordered", "cancelled"], "default": "ordered"},
    "notes": {"type": "str", "max_len": 1000, "default": ""},
}


def validate_partial(data, schema, nullable=()):
    """Validate only supplied keys for PATCH requests, preserving explicit nulls."""
    subset = {k: rules for k, rules in schema.items() if k in data}
    cleaned = validate(data, subset)
    for key in nullable:
        if key in data and data[key] is None:
            cleaned[key] = None
    return cleaned


def validate_purchase_items(raw):
    if not isinstance(raw, list) or not raw:
        raise ValidationError(fields={"items": "Add at least one line item."})
    if len(raw) > 50:
        raise ValidationError(fields={"items": "A purchase order can hold at most 50 lines."})
    cleaned, errors = [], {}
    seen = set()
    for idx, item in enumerate(raw):
        if not isinstance(item, dict):
            errors[f"items.{idx}"] = "Each line must be an object."
            continue
        try:
            row = validate(item, {
                "ingredient_id": {"required": True, "type": "int", "min": 1},
                "quantity": {"required": True, "type": "float", "min": 0.001, "max": 1000000},
                "unit_cost_cents": {"required": True, "type": "int", "min": 0, "max": 100000000},
            })
        except ValidationError as exc:
            for field, msg in exc.fields.items():
                errors[f"items.{idx}.{field}"] = msg
            continue
        if not db.session.get(Ingredient, row["ingredient_id"]):
            errors[f"items.{idx}.ingredient_id"] = "Ingredient not found."
        elif row["ingredient_id"] in seen:
            errors[f"items.{idx}.ingredient_id"] = "Duplicate ingredient line."
        else:
            seen.add(row["ingredient_id"])
        cleaned.append(row)
    if errors:
        raise ValidationError("Please correct the highlighted purchase lines.", fields=errors)
    return cleaned


def movement_delta(kind, quantity):
    """Convert UI quantity into a signed ledger delta."""
    if kind == "in":
        if quantity <= 0:
            raise ValidationError(fields={"quantity": "Stock-in quantity must be greater than zero."})
        return round(quantity, 3)
    if kind == "out":
        if quantity <= 0:
            raise ValidationError(fields={"quantity": "Stock-out quantity must be greater than zero."})
        return round(-quantity, 3)
    if quantity == 0:
        raise ValidationError(fields={"quantity": "Adjustment delta cannot be zero."})
    return round(quantity, 3)


def record_movement(ingredient, kind, delta, reason, reference, user_id):
    """Update on-hand stock atomically and append one ledger row; callers commit once."""
    delta = round(float(delta), 3)
    db.session.flush()
    new_qty_expr = db.func.round(Ingredient.current_qty + delta, 3)
    updated = db.session.execute(
        db.update(Ingredient)
        .where(Ingredient.id == ingredient.id, new_qty_expr >= 0)
        .values(current_qty=new_qty_expr)
    )
    if updated.rowcount == 0:
        db.session.refresh(ingredient)
        raise ValidationError(
            "This adjustment would drive stock below zero.",
            fields={"quantity": f"Only {ingredient.current_qty:g} {ingredient.unit} on hand."},
        )
    db.session.expire(ingredient, ["current_qty"])
    movement = StockMovement(
        ingredient_id=ingredient.id,
        kind=kind,
        quantity=delta,
        reason=reason,
        reference=reference,
        created_by=user_id,
    )
    db.session.add(movement)
    return movement


def inventory_summary(ingredients):
    active = [i for i in ingredients if i.is_active]
    valuations = [i.valuation_cents() for i in active]
    return {
        "sku_count": len(active),
        "valuation_cents": sum(valuations),
        "low_stock_count": sum(1 for i in active if i.status_info()["is_low"]),
        "critical_count": sum(1 for i in active if i.status_info()["status"] in ("critical", "out")),
        "pending_pos": Purchase.query.filter_by(status="ordered").count(),
        "active_suppliers": Supplier.query.filter_by(is_active=True).count(),
        "categories": sorted({i.category for i in active}),
    }


# ---- Public demo views ----

@api_bp.get("/inventory")
def get_inventory():
    ingredients = Ingredient.query.filter_by(is_active=True).order_by(Ingredient.sku).all()
    items = [i.to_dict() for i in ingredients]
    alerts = sorted([i for i in items if i["is_low"]], key=lambda i: (i["par_pct"], i["sku"]))
    recent = StockMovement.query.order_by(StockMovement.created_at.desc(), StockMovement.id.desc()).limit(12).all()
    return {
        "ingredients": items,
        "alerts": alerts,
        "summary": inventory_summary(ingredients),
        "recent_movements": [m.to_dict() for m in recent],
    }


@api_bp.get("/suppliers")
def get_suppliers():
    return {"items": [s.to_dict() for s in Supplier.query.filter_by(is_active=True).order_by(Supplier.name)]}


# ---- Ingredient CRUD (admin) ----

@api_bp.get("/admin/ingredients")
@roles_required("admin")
def admin_ingredients():
    return {"items": [i.to_dict() for i in Ingredient.query.order_by(Ingredient.sku)]}


@api_bp.post("/admin/ingredients")
@roles_required("admin")
def create_ingredient():
    data = validate(json_body(), INGREDIENT_SCHEMA)
    if Ingredient.query.filter_by(sku=data["sku"]).first():
        return api_error(409, "duplicate_sku", "An ingredient with that SKU already exists.",
                         fields={"sku": "SKU must be unique."})
    if data.get("supplier_id") and not db.session.get(Supplier, data["supplier_id"]):
        return api_error(400, "validation_error", "Supplier not found.",
                         fields={"supplier_id": "Choose an existing supplier."})
    ingredient = Ingredient(**data)
    db.session.add(ingredient)
    db.session.commit()
    return {"ingredient": ingredient.to_dict()}, 201


@api_bp.patch("/admin/ingredients/<int:ingredient_id>")
@roles_required("admin")
def update_ingredient(ingredient_id):
    ingredient = db.session.get(Ingredient, ingredient_id)
    if not ingredient:
        return api_error(404, "not_found", "Ingredient not found.")
    data = validate_partial(json_body(), INGREDIENT_SCHEMA, nullable=("supplier_id",))
    if "sku" in data and data["sku"] != ingredient.sku and Ingredient.query.filter_by(sku=data["sku"]).first():
        return api_error(409, "duplicate_sku", "An ingredient with that SKU already exists.",
                         fields={"sku": "SKU must be unique."})
    if data.get("supplier_id") and not db.session.get(Supplier, data["supplier_id"]):
        return api_error(400, "validation_error", "Supplier not found.",
                         fields={"supplier_id": "Choose an existing supplier."})
    for key, value in data.items():
        setattr(ingredient, key, value)
    db.session.commit()
    return {"ingredient": ingredient.to_dict()}


@api_bp.delete("/admin/ingredients/<int:ingredient_id>")
@roles_required("admin")
def delete_ingredient(ingredient_id):
    ingredient = db.session.get(Ingredient, ingredient_id)
    if not ingredient:
        return api_error(404, "not_found", "Ingredient not found.")
    if ingredient.movements or PurchaseItem.query.filter_by(ingredient_id=ingredient_id).first():
        return api_error(409, "conflict", "This ingredient is referenced by ledger entries or purchase orders.")
    db.session.delete(ingredient)
    db.session.commit()
    return {"ok": True}


# ---- Stock movements (admin / staff) ----

@api_bp.get("/stock/movements")
@roles_required("admin", "staff")
def get_movements():
    query = StockMovement.query
    if request.args.get("ingredient_id"):
        try:
            query = query.filter_by(ingredient_id=int(request.args["ingredient_id"]))
        except ValueError:
            return api_error(400, "validation_error", "Invalid ingredient_id.")
    if request.args.get("kind") in ("in", "out", "adjust"):
        query = query.filter_by(kind=request.args["kind"])
    try:
        limit = min(max(int(request.args.get("limit", 100)), 1), 500)
    except ValueError:
        return api_error(400, "validation_error", "Invalid limit.")
    rows = query.order_by(StockMovement.created_at.desc(), StockMovement.id.desc()).limit(limit).all()
    return {"items": [m.to_dict() for m in rows], "count": len(rows)}


@api_bp.post("/stock/movements")
@roles_required("admin", "staff")
def create_movement():
    data = validate(json_body(), MOVEMENT_SCHEMA)
    ingredient = db.session.get(Ingredient, data["ingredient_id"])
    if not ingredient:
        return api_error(400, "validation_error", "Ingredient not found.",
                         fields={"ingredient_id": "Choose an existing ingredient."})
    delta = movement_delta(data["kind"], data["quantity"])
    user = current_user()
    try:
        movement = record_movement(ingredient, data["kind"], delta, data["reason"], data["reference"], user.id)
        db.session.commit()
    except ValidationError:
        db.session.rollback()
        raise
    return {"movement": movement.to_dict(), "ingredient": ingredient.to_dict()}, 201


# ---- Suppliers ----

@api_bp.get("/admin/suppliers")
@roles_required("admin")
def admin_suppliers():
    return {"items": [s.to_dict() for s in Supplier.query.order_by(Supplier.name)]}


@api_bp.post("/admin/suppliers")
@roles_required("admin")
def create_supplier():
    data = validate(json_body(), SUPPLIER_SCHEMA)
    if Supplier.query.filter_by(name=data["name"]).first():
        return api_error(409, "duplicate_supplier", "A supplier with that name already exists.",
                         fields={"name": "Supplier name must be unique."})
    supplier = Supplier(**data)
    db.session.add(supplier)
    db.session.commit()
    return {"supplier": supplier.to_dict()}, 201


@api_bp.patch("/admin/suppliers/<int:supplier_id>")
@roles_required("admin")
def update_supplier(supplier_id):
    supplier = db.session.get(Supplier, supplier_id)
    if not supplier:
        return api_error(404, "not_found", "Supplier not found.")
    data = validate_partial(json_body(), SUPPLIER_SCHEMA)
    if "name" in data and data["name"] != supplier.name and Supplier.query.filter_by(name=data["name"]).first():
        return api_error(409, "duplicate_supplier", "A supplier with that name already exists.",
                         fields={"name": "Supplier name must be unique."})
    for key, value in data.items():
        setattr(supplier, key, value)
    db.session.commit()
    return {"supplier": supplier.to_dict()}


@api_bp.delete("/admin/suppliers/<int:supplier_id>")
@roles_required("admin")
def delete_supplier(supplier_id):
    supplier = db.session.get(Supplier, supplier_id)
    if not supplier:
        return api_error(404, "not_found", "Supplier not found.")
    if Ingredient.query.filter_by(supplier_id=supplier_id).first() or Purchase.query.filter_by(supplier_id=supplier_id).first():
        return api_error(409, "conflict", "This supplier has linked ingredients or purchase orders.")
    db.session.delete(supplier)
    db.session.commit()
    return {"ok": True}


# ---- Purchase orders (admin / staff) ----

@api_bp.get("/admin/purchases")
@roles_required("admin", "staff")
def get_purchases():
    rows = Purchase.query.order_by(Purchase.ordered_date.desc(), Purchase.id.desc()).all()
    return {"items": [p.to_dict() for p in rows]}


@api_bp.post("/admin/purchases")
@roles_required("admin", "staff")
def create_purchase():
    data = json_body()
    errors = {}
    try:
        purchase_data = validate(data, PURCHASE_SCHEMA)
    except ValidationError as exc:
        errors.update(exc.fields)
        purchase_data = {}
    try:
        items_data = validate_purchase_items(data.get("items"))
    except ValidationError as exc:
        errors.update(exc.fields)
    if errors:
        raise ValidationError(fields=errors)
    raw_ordered = purchase_data["ordered_date"]
    purchase_data["ordered_date"] = date.fromisoformat(raw_ordered) if raw_ordered else date.today()
    if Purchase.query.filter_by(po_number=purchase_data["po_number"]).first():
        return api_error(409, "duplicate_po", "A purchase order with that number already exists.",
                         fields={"po_number": "PO number must be unique."})
    if not db.session.get(Supplier, purchase_data["supplier_id"]):
        return api_error(400, "validation_error", "Supplier not found.",
                         fields={"supplier_id": "Choose an existing supplier."})
    total = sum(int(round(row["quantity"] * row["unit_cost_cents"])) for row in items_data)
    purchase = Purchase(**purchase_data, total_cents=total)
    for row in items_data:
        purchase.items.append(PurchaseItem(**row))
    db.session.add(purchase)
    db.session.commit()
    return {"purchase": purchase.to_dict()}, 201


@api_bp.post("/admin/purchases/<int:purchase_id>/receive")
@roles_required("admin", "staff")
def receive_purchase(purchase_id):
    purchase = db.session.get(Purchase, purchase_id)
    if not purchase:
        return api_error(404, "not_found", "Purchase order not found.")
    if purchase.status != "ordered":
        return api_error(409, "conflict", "Only an ordered purchase can be received (no double-receiving).")
    user = current_user()
    movements = []
    try:
        for item in purchase.items:
            ingredient = db.session.get(Ingredient, item.ingredient_id)
            if not ingredient:
                raise ValidationError("A purchase line references a missing ingredient.")
            movements.append(record_movement(
                ingredient, "in", float(item.quantity),
                f"Received {purchase.po_number}", purchase.po_number, user.id,
            ))
        purchase.status = "received"
        db.session.commit()
    except ValidationError:
        db.session.rollback()
        raise
    except Exception:
        db.session.rollback()
        raise
    return {"purchase": purchase.to_dict(), "movements": [m.to_dict() for m in movements]}


# ---- CSV export (admin / staff) ----

@api_bp.get("/inventory/export.csv")
@roles_required("admin", "staff")
def export_csv():
    rows = Ingredient.query.order_by(Ingredient.sku).all()
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\n")
    writer.writerow(["SKU", "Ingredient", "Category", "Unit", "On Hand", "Par Level",
                     "Unit Cost (cents)", "Valuation (cents)", "Status", "Supplier"])
    for row in rows:
        writer.writerow([
            csv_safe(row.sku), csv_safe(row.name), csv_safe(row.category), csv_safe(row.unit),
            f"{row.current_qty:g}", f"{row.par_level:g}", row.unit_cost_cents,
            row.valuation_cents(), csv_safe(row.status_info()["status"]),
            csv_safe(row.supplier.name if row.supplier else ""),
        ])
    valuation = sum(row.valuation_cents() for row in rows if row.is_active)
    return Response(
        buf.getvalue(),
        mimetype="text/csv",
        headers={
            "Content-Disposition": 'attachment; filename="mill-and-stock-ledger.csv"',
            "X-Inventory-Valuation-Cents": str(valuation),
        },
    )
