"""Sable & Ember Analytics - SQL-backed analytics, inventory and admin endpoints."""
import csv
import io
import re
from datetime import date, timedelta

from flask import Blueprint, Response, request

from .auth import roles_required
from .domain_models import InventorySnapshot, Product, Sale, SaleLine
from .extensions import db
from .security import (
    ValidationError,
    api_error,
    csv_safe,
    json_body,
    rate_limit,
    validate,
)

api_bp = Blueprint("api", __name__, url_prefix="/api")

DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
PAYMENT_METHODS = ["card", "cash", "mobile", "gift"]
MAX_RANGE_DAYS = 366

PRODUCT_SCHEMA = {
    "code": {"required": True, "type": "str", "min_len": 2, "max_len": 32},
    "name": {"required": True, "type": "str", "min_len": 2, "max_len": 120},
    "category": {"required": True, "type": "str", "min_len": 2, "max_len": 60},
    "price_cents": {"required": True, "type": "int", "min": 1, "max": 1000000},
    "is_active": {"type": "bool", "default": True},
}
SALE_SCHEMA = {
    "receipt_no": {"max_len": 40, "default": None},
    "sale_date": {"required": True, "type": "date"},
    "hour": {"required": True, "type": "int", "min": 0, "max": 23},
    "payment_method": {"required": True, "type": "str", "allowed": PAYMENT_METHODS},
    "discount_cents": {"type": "int", "min": 0, "max": 1000000, "default": 0},
    "tax_cents": {"type": "int", "min": 0, "max": 1000000, "default": 0},
}


def _parse_date_arg(value, field):
    if not isinstance(value, str) or not DATE_RE.match(value):
        raise ValidationError(fields={field: "Use a YYYY-MM-DD date."})
    try:
        parsed = date.fromisoformat(value)
    except ValueError:
        raise ValidationError(fields={field: "Use a valid calendar date."})
    if parsed.isoformat() != value:
        raise ValidationError(fields={field: "Use a YYYY-MM-DD date."})
    return parsed


def _request_range():
    """Parse and validate from/to query parameters, defaulting to the last 30 days."""
    end = _parse_date_arg(request.args["to"], "to") if "to" in request.args else date.today()
    start = (_parse_date_arg(request.args["from"], "from") if "from" in request.args
             else end - timedelta(days=29))
    if start > end:
        raise ValidationError(fields={"from": "Start date must be on or before the end date."})
    if (end - start).days + 1 > MAX_RANGE_DAYS:
        raise ValidationError(fields={"to": f"Date range cannot exceed {MAX_RANGE_DAYS} days."})
    return start, end


def _iter_dates(start, end):
    day = start
    while day <= end:
        yield day
        day += timedelta(days=1)


def _totals(start, end):
    """Authoritative revenue/order totals computed directly from Sale rows."""
    row = db.session.query(
        db.func.coalesce(db.func.sum(Sale.total_cents), 0).label("revenue_cents"),
        db.func.count(Sale.id).label("orders"),
        db.func.coalesce(db.func.sum(Sale.discount_cents), 0).label("discount_cents"),
        db.func.coalesce(db.func.sum(Sale.tax_cents), 0).label("tax_cents"),
    ).filter(Sale.sale_date >= start.isoformat(), Sale.sale_date <= end.isoformat()).one()
    items_sold = db.session.query(
        db.func.coalesce(db.func.sum(SaleLine.quantity), 0)
    ).join(Sale, SaleLine.sale_id == Sale.id).filter(
        Sale.sale_date >= start.isoformat(), Sale.sale_date <= end.isoformat()
    ).scalar() or 0
    revenue = int(row.revenue_cents)
    orders = int(row.orders)
    return {
        "revenue_cents": revenue,
        "orders": orders,
        "average_order_cents": round(revenue / orders) if orders else 0,
        "items_sold": int(items_sold),
        "discount_cents": int(row.discount_cents),
        "tax_cents": int(row.tax_cents),
    }


def _daily_series(start, end):
    rows = db.session.query(
        Sale.sale_date,
        db.func.coalesce(db.func.sum(Sale.total_cents), 0).label("revenue_cents"),
        db.func.count(Sale.id).label("orders"),
    ).filter(Sale.sale_date >= start.isoformat(), Sale.sale_date <= end.isoformat()
             ).group_by(Sale.sale_date).all()
    by_date = {day: (int(revenue), int(orders)) for day, revenue, orders in rows}
    return [{"date": day.isoformat(), "revenue_cents": by_date.get(day.isoformat(), (0, 0))[0],
             "orders": by_date.get(day.isoformat(), (0, 0))[1]} for day in _iter_dates(start, end)]


def _category_mix(start, end):
    rows = db.session.query(
        Product.category,
        db.func.coalesce(db.func.sum(SaleLine.line_cents), 0).label("revenue_cents"),
        db.func.coalesce(db.func.sum(SaleLine.quantity), 0).label("quantity"),
    ).join(SaleLine, SaleLine.product_id == Product.id
           ).join(Sale, Sale.id == SaleLine.sale_id
                  ).filter(Sale.sale_date >= start.isoformat(), Sale.sale_date <= end.isoformat()
                           ).group_by(Product.category).order_by(db.func.sum(SaleLine.line_cents).desc()).all()
    total = sum(int(r.revenue_cents) for r in rows)
    return [{
        "category": category,
        "revenue_cents": int(revenue),
        "quantity": int(quantity),
        "share_pct": round(int(revenue) / total * 100, 1) if total else 0.0,
    } for category, revenue, quantity in rows]


def _hourly_traffic(start, end):
    rows = db.session.query(
        Sale.hour,
        db.func.count(Sale.id).label("orders"),
        db.func.coalesce(db.func.sum(Sale.total_cents), 0).label("revenue_cents"),
    ).filter(Sale.sale_date >= start.isoformat(), Sale.sale_date <= end.isoformat()
             ).group_by(Sale.hour).all()
    by_hour = {int(hour): (int(orders), int(revenue)) for hour, orders, revenue in rows}
    return [{"hour": hour,
             "orders": by_hour.get(hour, (0, 0))[0],
             "revenue_cents": by_hour.get(hour, (0, 0))[1]} for hour in range(24)]


def _best_sellers(start, end, limit=10):
    rows = db.session.query(
        Product.name.label("product"),
        Product.category,
        db.func.coalesce(db.func.sum(SaleLine.quantity), 0).label("quantity"),
        db.func.coalesce(db.func.sum(SaleLine.line_cents), 0).label("revenue_cents"),
    ).join(SaleLine, SaleLine.product_id == Product.id
           ).join(Sale, Sale.id == SaleLine.sale_id
                  ).filter(Sale.sale_date >= start.isoformat(), Sale.sale_date <= end.isoformat()
                           ).group_by(Product.id, Product.name, Product.category
                                      ).order_by(db.func.sum(SaleLine.quantity).desc(),
                                                 db.func.sum(SaleLine.line_cents).desc(),
                                                 Product.name.asc()).limit(limit).all()
    return [{"product": r.product, "category": r.category,
             "quantity": int(r.quantity), "revenue_cents": int(r.revenue_cents)} for r in rows]


def _pct_change(current, previous):
    if not previous:
        return None
    return round((current - previous) / previous * 100, 1)


def _comparison(start, end, current):
    span = (end - start).days + 1
    prev_end = start - timedelta(days=1)
    prev_start = prev_end - timedelta(days=span - 1)
    prev = _totals(prev_start, prev_end)
    return {
        "previous_from": prev_start.isoformat(),
        "previous_to": prev_end.isoformat(),
        "revenue_cents": prev["revenue_cents"],
        "orders": prev["orders"],
        "average_order_cents": prev["average_order_cents"],
        "items_sold": prev["items_sold"],
        "revenue_delta_cents": current["revenue_cents"] - prev["revenue_cents"],
        "orders_delta": current["orders"] - prev["orders"],
        "revenue_change_pct": _pct_change(current["revenue_cents"], prev["revenue_cents"]),
        "orders_change_pct": _pct_change(current["orders"], prev["orders"]),
        "average_order_change_pct": _pct_change(current["average_order_cents"], prev["average_order_cents"]),
        "items_sold_change_pct": _pct_change(current["items_sold"], prev["items_sold"]),
    }


def inventory_indicators():
    """Current inventory snapshot, stock alerts and stock valuation."""
    latest = db.session.query(db.func.max(InventorySnapshot.snapshot_date)).scalar()
    dates = [r[0] for r in db.session.query(InventorySnapshot.snapshot_date
                                            ).distinct().order_by(InventorySnapshot.snapshot_date.desc()).all()]
    if not latest:
        return {"snapshot_date": None, "total_items": 0, "low_stock_count": 0,
                "valuation_cents": 0, "items": [], "alerts": [], "snapshot_dates": []}
    rows = InventorySnapshot.query.filter_by(snapshot_date=latest).all()
    rows = sorted(rows, key=lambda r: (not r.below_par, r.ingredient_name.lower()))
    items = [r.to_dict() for r in rows]
    alerts = [item for item in items if item["below_par"]]
    return {
        "snapshot_date": latest,
        "total_items": len(items),
        "low_stock_count": len(alerts),
        "valuation_cents": sum(item["valuation_cents"] for item in items),
        "items": items,
        "alerts": alerts,
        "snapshot_dates": dates,
    }


@api_bp.get("/analytics")
def analytics():
    start, end = _request_range()
    totals = _totals(start, end)
    return {
        "from": start.isoformat(),
        "to": end.isoformat(),
        "days": (end - start).days + 1,
        **totals,
        "daily_series": _daily_series(start, end),
        "category_mix": _category_mix(start, end),
        "hourly_traffic": _hourly_traffic(start, end),
        "best_sellers": _best_sellers(start, end),
        "comparison": _comparison(start, end, totals),
        "inventory": inventory_indicators(),
    }


@api_bp.get("/analytics/export.csv")
@rate_limit(20, 60, "analytics_export")
def analytics_export_csv():
    start, end = _request_range()
    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\r\n")
    writer.writerow(["date", "revenue_cents", "orders"])
    for row in _daily_series(start, end):
        writer.writerow([csv_safe(row["date"]), row["revenue_cents"], row["orders"]])
    filename = f"sable-ember-analytics-{start.isoformat()}-{end.isoformat()}.csv"
    return Response(
        buffer.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@api_bp.get("/products")
def public_products():
    """Active product catalogue used by the sales-entry form."""
    products = Product.query.filter_by(is_active=True).order_by(Product.category, Product.name).all()
    return {"items": [p.to_dict() for p in products]}


@api_bp.get("/inventory/indicators")
@roles_required("admin", "staff")
def get_inventory_indicators():
    return inventory_indicators()


@api_bp.get("/admin/sales")
@roles_required("admin", "staff")
def admin_sales():
    day = _parse_date_arg(request.args["date"], "date") if "date" in request.args else None
    query = Sale.query.options(db.joinedload(Sale.lines).joinedload(SaleLine.product))
    if day:
        query = query.filter(Sale.sale_date == day.isoformat())
    sales = query.order_by(Sale.sale_date.desc(), Sale.id.desc()).limit(50).all()
    return {"items": [s.to_dict() for s in sales], "count": len(sales),
            "date": day.isoformat() if day else None}


@api_bp.post("/admin/sales")
@roles_required("admin", "staff")
def record_sale():
    raw_body = json_body()
    data = validate(raw_body, SALE_SCHEMA)
    raw_lines = raw_body.get("lines")
    if not isinstance(raw_lines, list) or not (1 <= len(raw_lines) <= 20):
        raise ValidationError(fields={"lines": "Include between 1 and 20 product lines."})

    lines = []
    line_errors = []
    for idx, entry in enumerate(raw_lines, start=1):
        if not isinstance(entry, dict):
            line_errors.append(f"Line {idx} must be an object.")
            continue
        product_id, quantity = entry.get("product_id"), entry.get("quantity")
        bad_int = lambda v: isinstance(v, bool) or not isinstance(v, int)
        if bad_int(product_id) or product_id < 1:
            line_errors.append(f"Line {idx}: select a valid product.")
            continue
        if bad_int(quantity) or not (1 <= quantity <= 100):
            line_errors.append(f"Line {idx}: quantity must be 1-100.")
            continue
        product = db.session.get(Product, product_id)
        if not product or not product.is_active:
            line_errors.append(f"Line {idx}: product is unavailable.")
            continue
        lines.append((product, quantity, product.price_cents * quantity))
    if line_errors:
        raise ValidationError(fields={"lines": " ".join(line_errors)})

    subtotal = sum(line_cents for _, _, line_cents in lines)
    if data["discount_cents"] > subtotal:
        raise ValidationError(fields={"discount_cents": "Discount cannot exceed the sale subtotal."})

    receipt_no = data.get("receipt_no")
    if receipt_no:
        if Sale.query.filter_by(receipt_no=receipt_no).first():
            return api_error(409, "duplicate_receipt", "That receipt number is already recorded.",
                             fields={"receipt_no": "Receipt number must be unique."})
    else:
        prefix = f"SE-{data['sale_date'].replace('-', '')}-"
        seq = (db.session.query(db.func.count(Sale.id)).filter(Sale.receipt_no.like(prefix + "%")).scalar() or 0) + 1
        while db.session.query(Sale.id).filter_by(receipt_no=f"{prefix}{seq:03d}").first():
            seq += 1
        receipt_no = f"{prefix}{seq:03d}"

    total_cents = subtotal - data["discount_cents"] + data["tax_cents"]
    sale = Sale(
        receipt_no=receipt_no,
        sale_date=data["sale_date"],
        hour=data["hour"],
        payment_method=data["payment_method"],
        total_cents=total_cents,
        tax_cents=data["tax_cents"],
        discount_cents=data["discount_cents"],
    )
    for product, quantity, line_cents in lines:
        sale.lines.append(SaleLine(product_id=product.id, quantity=quantity,
                                   unit_cents=product.price_cents, line_cents=line_cents))
    try:
        db.session.add(sale)
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
    return {"sale": sale.to_dict(), "message": "Sale recorded."}, 201


@api_bp.get("/admin/products")
@roles_required("admin")
def admin_products():
    products = Product.query.order_by(Product.category, Product.name).all()
    return {"items": [p.to_dict() for p in products]}


@api_bp.post("/admin/products")
@roles_required("admin")
def create_product():
    data = validate(json_body(), PRODUCT_SCHEMA)
    if Product.query.filter_by(code=data["code"]).first():
        return api_error(409, "duplicate_code", "A product with that code already exists.",
                         fields={"code": "Code must be unique."})
    product = Product(**data)
    db.session.add(product)
    db.session.commit()
    return {"product": product.to_dict(), "message": "Product created."}, 201


@api_bp.put("/admin/products/<int:product_id>")
@roles_required("admin")
def update_product(product_id):
    product = db.session.get(Product, product_id)
    if not product:
        return api_error(404, "not_found", "Product not found.")
    data = validate(json_body(), PRODUCT_SCHEMA)
    duplicate = Product.query.filter(Product.code == data["code"], Product.id != product_id).first()
    if duplicate:
        return api_error(409, "duplicate_code", "A product with that code already exists.",
                         fields={"code": "Code must be unique."})
    for key, value in data.items():
        setattr(product, key, value)
    db.session.commit()
    return {"product": product.to_dict(), "message": "Product updated."}


@api_bp.delete("/admin/products/<int:product_id>")
@roles_required("admin")
def delete_product(product_id):
    product = db.session.get(Product, product_id)
    if not product:
        return api_error(404, "not_found", "Product not found.")
    referenced = db.session.query(SaleLine.id).filter_by(product_id=product_id).first() is not None
    if referenced:
        product.is_active = False
        db.session.commit()
        return {"ok": True, "deactivated": True,
                "message": "Product deactivated; historical sales remain intact."}
    db.session.delete(product)
    db.session.commit()
    return {"ok": True, "deactivated": False, "message": "Product deleted."}
