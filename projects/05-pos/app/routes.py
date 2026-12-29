"""Counter OS — catalogue, authoritative till calculations, sales and closing reports."""
import csv
import io
from datetime import date, datetime, time, timedelta

from flask import Blueprint, Response, request

from .auth import current_user, roles_required
from .core_models import utcnow
from .domain_models import DiscountCode, Product, Sale, SaleItem
from .extensions import db
from .security import ValidationError, api_error, csv_safe, json_body, validate

api_bp = Blueprint("api", __name__, url_prefix="/api")

TAX_NUMERATOR = 85       # 8.5% -> 85 / 1000
TAX_DENOMINATOR = 1000
PAYMENT_METHODS = ["cash", "card", "mobile"]

PRODUCT_SCHEMA = {
    "sku": {"required": True, "type": "str", "min_len": 2, "max_len": 32},
    "name": {"required": True, "type": "str", "min_len": 2, "max_len": 120},
    "category": {"required": True, "type": "str", "min_len": 2, "max_len": 40},
    "price_cents": {"required": True, "type": "int", "min": 1, "max": 100000},
    "is_active": {"type": "bool", "default": True},
    "sort_order": {"type": "int", "min": 0, "max": 999, "default": 0},
}
DISCOUNT_SCHEMA = {
    "code": {"required": True, "type": "str", "min_len": 2, "max_len": 40},
    "percent_off": {"required": True, "type": "int", "min": 0, "max": 100},
    "is_active": {"type": "bool", "default": True},
}
ITEM_SCHEMA = {
    "product_id": {"required": True, "type": "int", "min": 1},
    "quantity": {"required": True, "type": "int", "min": 1, "max": 99},
}
SALE_SCHEMA = {
    "items": {"required": True, "type": "list"},
    "discount_code": {"type": "str", "max_len": 40, "default": None},
    "payment_method": {"type": "str", "allowed": PAYMENT_METHODS, "default": "card"},
}


def round_half_up(numerator, denominator):
    return (numerator + denominator // 2) // denominator


def compute_totals(lines, discount=None):
    """Return authoritative integer-cent totals from snapshotted line data."""
    subtotal = sum(line["unit_price_cents"] * line["quantity"] for line in lines)
    percent = discount.percent_off if discount else 0
    discount_cents = round_half_up(subtotal * percent, 100)
    discounted = subtotal - discount_cents
    tax_cents = round_half_up(discounted * TAX_NUMERATOR, TAX_DENOMINATOR)
    return {
        "subtotal_cents": subtotal,
        "discount_cents": discount_cents,
        "tax_cents": tax_cents,
        "total_cents": discounted + tax_cents,
    }


def create_sale(cashier, lines, discount, payment_method, created_at=None):
    """Persist a Sale and its SaleItems. Caller is responsible for committing."""
    totals = compute_totals(lines, discount)
    created_at = created_at or utcnow()
    sale = Sale(
        receipt_no="PENDING",
        cashier_id=cashier.id,
        discount_code=discount.code if discount else None,
        payment_method=payment_method,
        status="completed",
        created_at=created_at,
        **totals,
    )
    db.session.add(sale)
    db.session.flush()
    sale.receipt_no = f"R-{created_at:%Y%m%d}-{sale.id:04d}"
    for line in lines:
        db.session.add(SaleItem(
            sale_id=sale.id,
            product_id=line["product_id"],
            product_name=line["product_name"],
            unit_price_cents=line["unit_price_cents"],
            quantity=line["quantity"],
            line_total_cents=line["unit_price_cents"] * line["quantity"],
        ))
    return sale


def parse_date(default_today=True):
    raw = request.args.get("date")
    if not raw and default_today:
        return utcnow().date()
    schema = {"date": {"required": True, "type": "date"}}
    return date.fromisoformat(validate({"date": raw}, schema)["date"])


def day_bounds(day):
    return datetime.combine(day, time.min), datetime.combine(day + timedelta(days=1), time.min)


def sales_for_day(day):
    start, end = day_bounds(day)
    return (Sale.query.filter(Sale.created_at >= start, Sale.created_at < end)
            .order_by(Sale.created_at.desc(), Sale.id.desc()).all())


# ---- Public catalogue ----
@api_bp.get("/products")
def list_products():
    products = Product.query.filter_by(is_active=True).order_by(Product.sort_order, Product.id).all()
    discounts = (DiscountCode.query.filter_by(is_active=True).order_by(DiscountCode.code).all())
    return {
        "products": [p.to_dict() for p in products],
        "categories": list(dict.fromkeys(p.category for p in products)),
        "discounts": [{"code": d.code, "percent_off": d.percent_off} for d in discounts],
    }


# ---- Sales ----
@api_bp.post("/sales")
@roles_required("admin", "staff")
def create_sale_endpoint():
    data = validate(json_body(), SALE_SCHEMA)
    raw_items = data["items"]
    if not isinstance(raw_items, list) or not raw_items:
        raise ValidationError(fields={"items": "Add at least one product to the till."})
    if len(raw_items) > 50:
        raise ValidationError(fields={"items": "A sale can contain at most 50 lines."})

    quantities = {}
    errors = {}
    for idx, entry in enumerate(raw_items):
        if not isinstance(entry, dict):
            errors[f"items.{idx}"] = "Each line must be an object."
            continue
        try:
            cleaned = validate(entry, ITEM_SCHEMA)
        except ValidationError as exc:
            for key, msg in exc.fields.items():
                errors[f"items.{idx}.{key}"] = msg
            continue
        pid, qty = cleaned["product_id"], cleaned["quantity"]
        quantities[pid] = quantities.get(pid, 0) + qty
        if quantities[pid] > 99:
            errors[f"items.{idx}.quantity"] = "Maximum 99 units per product."
    if errors:
        raise ValidationError(fields=errors)

    products = {p.id: p for p in Product.query.filter(Product.id.in_(quantities.keys())).all()}
    lines, item_errors = [], {}
    for pid, qty in quantities.items():
        product = products.get(pid)
        if product is None:
            item_errors["items"] = f"Product #{pid} does not exist."
        elif not product.is_active:
            item_errors["items"] = f"{product.name} ({product.sku}) is not available for sale."
        else:
            lines.append({
                "product_id": product.id,
                "product_name": product.name,
                "unit_price_cents": product.price_cents,
                "quantity": qty,
            })
    if item_errors:
        raise ValidationError(fields=item_errors)

    discount = None
    code = (data.get("discount_code") or "").strip().upper()
    if code:
        discount = DiscountCode.query.filter_by(code=code).first()
        if not discount or not discount.is_active:
            raise ValidationError(fields={"discount_code": "Discount code is invalid or inactive."})

    try:
        sale = create_sale(current_user(), lines, discount, data["payment_method"])
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
    return {"sale": sale.to_dict()}, 201


@api_bp.get("/sales")
@roles_required("admin", "staff")
def list_sales():
    day = parse_date(default_today=False) if request.args.get("date") else None
    query = Sale.query
    if day:
        start, end = day_bounds(day)
        query = query.filter(Sale.created_at >= start, Sale.created_at < end)
    sales = query.order_by(Sale.created_at.desc(), Sale.id.desc()).all()
    return {"items": [s.to_dict() for s in sales], "date": day.isoformat() if day else None}


@api_bp.get("/sales/<int:sale_id>")
@roles_required("admin", "staff")
def get_sale(sale_id):
    sale = db.session.get(Sale, sale_id)
    if sale is None:
        return api_error(404, "not_found", "Sale not found.")
    return {"sale": sale.to_dict()}


@api_bp.post("/sales/<int:sale_id>/void")
@roles_required("admin")
def void_sale(sale_id):
    sale = db.session.get(Sale, sale_id)
    if sale is None:
        return api_error(404, "not_found", "Sale not found.")
    if sale.status == "void":
        return api_error(409, "already_void", "This receipt has already been voided.")
    sale.status = "void"
    db.session.commit()
    return {"sale": sale.to_dict()}


# ---- Daily closing ----
@api_bp.get("/closing")
@roles_required("admin", "staff")
def closing_report():
    day = parse_date()
    sales = [s for s in sales_for_day(day) if s.status == "completed"]
    completed_ids = [s.id for s in sales]
    void_count = sum(1 for s in sales_for_day(day) if s.status == "void")

    breakdown = {method: {"method": method, "count": 0, "total_cents": 0} for method in PAYMENT_METHODS}
    for sale in sales:
        entry = breakdown[sale.payment_method]
        entry["count"] += 1
        entry["total_cents"] += sale.total_cents

    product_totals = {}
    if completed_ids:
        rows = (db.session.query(SaleItem.product_id, SaleItem.product_name, SaleItem.quantity,
                                 SaleItem.line_total_cents)
                .filter(SaleItem.sale_id.in_(completed_ids)).all())
        for pid, name, qty, revenue in rows:
            key = pid if pid is not None else name
            agg = product_totals.setdefault(key, {"product_id": pid, "product_name": name,
                                                  "quantity": 0, "revenue_cents": 0})
            agg["quantity"] += qty
            agg["revenue_cents"] += revenue
    top_products = sorted(product_totals.values(), key=lambda x: (-x["quantity"], -x["revenue_cents"],
                                                                   x["product_name"]))[:5]

    return {
        "date": day.isoformat(),
        "sales_count": len(sales),
        "void_count": void_count,
        "gross_cents": sum(s.subtotal_cents for s in sales),
        "discounts_cents": sum(s.discount_cents for s in sales),
        "tax_cents": sum(s.tax_cents for s in sales),
        "net_cents": sum(s.total_cents for s in sales),
        "payment_breakdown": [breakdown[m] for m in PAYMENT_METHODS],
        "top_products": top_products,
    }


@api_bp.get("/closing/export.csv")
@roles_required("admin", "staff")
def closing_export():
    day = parse_date()
    sales = sales_for_day(day)
    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\r\n")
    writer.writerow(["receipt_no", "created_at", "cashier", "payment_method", "status",
                     "discount_code", "subtotal_cents", "discount_cents", "tax_cents",
                     "total_cents", "item_count"])
    for sale in sales:
        writer.writerow([
            csv_safe(sale.receipt_no),
            csv_safe(sale.created_at.isoformat() + "Z"),
            csv_safe(sale.cashier.name if sale.cashier else ""),
            csv_safe(sale.payment_method),
            csv_safe(sale.status),
            csv_safe(sale.discount_code or ""),
            sale.subtotal_cents,
            sale.discount_cents,
            sale.tax_cents,
            sale.total_cents,
            len(sale.items),
        ])
    return Response(
        buffer.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": f'attachment; filename="counter-os-closing-{day.isoformat()}.csv"'},
    )


# ---- Admin: products ----
@api_bp.get("/admin/products")
@roles_required("admin")
def admin_products():
    items = Product.query.order_by(Product.sort_order, Product.id).all()
    return {"items": [p.to_dict() for p in items]}


@api_bp.post("/admin/products")
@roles_required("admin")
def create_product():
    data = validate(json_body(), PRODUCT_SCHEMA)
    if Product.query.filter_by(sku=data["sku"]).first():
        return api_error(409, "duplicate_sku", "A product with that SKU already exists.",
                         fields={"sku": "SKU must be unique."})
    product = Product(**data)
    db.session.add(product)
    db.session.commit()
    return {"product": product.to_dict()}, 201


@api_bp.put("/admin/products/<int:product_id>")
@api_bp.patch("/admin/products/<int:product_id>")
@roles_required("admin")
def update_product(product_id):
    product = db.session.get(Product, product_id)
    if product is None:
        return api_error(404, "not_found", "Product not found.")
    schema = PRODUCT_SCHEMA if request.method == "PUT" else {k: {**v, "required": False} for k, v in PRODUCT_SCHEMA.items()}
    data = validate(json_body(), schema)
    if "sku" in data and Product.query.filter(Product.sku == data["sku"], Product.id != product_id).first():
        return api_error(409, "duplicate_sku", "A product with that SKU already exists.",
                         fields={"sku": "SKU must be unique."})
    for key, value in data.items():
        setattr(product, key, value)
    db.session.commit()
    return {"product": product.to_dict()}


@api_bp.delete("/admin/products/<int:product_id>")
@roles_required("admin")
def delete_product(product_id):
    product = db.session.get(Product, product_id)
    if product is None:
        return api_error(404, "not_found", "Product not found.")
    for item in SaleItem.query.filter_by(product_id=product_id).all():
        item.product_id = None
    db.session.delete(product)
    db.session.commit()
    return {"ok": True}


# ---- Admin: discounts ----
@api_bp.get("/admin/discounts")
@roles_required("admin")
def admin_discounts():
    items = DiscountCode.query.order_by(DiscountCode.code).all()
    return {"items": [d.to_dict() for d in items]}


@api_bp.post("/admin/discounts")
@roles_required("admin")
def create_discount():
    data = validate(json_body(), DISCOUNT_SCHEMA)
    data["code"] = data["code"].upper()
    if DiscountCode.query.filter_by(code=data["code"]).first():
        return api_error(409, "duplicate_code", "A discount with that code already exists.",
                         fields={"code": "Code must be unique."})
    discount = DiscountCode(**data)
    db.session.add(discount)
    db.session.commit()
    return {"discount": discount.to_dict()}, 201


@api_bp.patch("/admin/discounts/<int:discount_id>")
@roles_required("admin")
def update_discount(discount_id):
    discount = db.session.get(DiscountCode, discount_id)
    if discount is None:
        return api_error(404, "not_found", "Discount not found.")
    schema = {k: {**v, "required": False} for k, v in DISCOUNT_SCHEMA.items()}
    data = validate(json_body(), schema)
    if "code" in data:
        data["code"] = data["code"].upper()
        if DiscountCode.query.filter(DiscountCode.code == data["code"], DiscountCode.id != discount_id).first():
            return api_error(409, "duplicate_code", "A discount with that code already exists.",
                             fields={"code": "Code must be unique."})
    for key, value in data.items():
        setattr(discount, key, value)
    db.session.commit()
    return {"discount": discount.to_dict()}


@api_bp.delete("/admin/discounts/<int:discount_id>")
@roles_required("admin")
def delete_discount(discount_id):
    discount = db.session.get(DiscountCode, discount_id)
    if discount is None:
        return api_error(404, "not_found", "Discount not found.")
    db.session.delete(discount)
    db.session.commit()
    return {"ok": True}
