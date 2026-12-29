"""Sable & Ember Analytics - transactional sales, product and inventory models."""
from .core_models import utcnow  # noqa: F401
from .extensions import db


class Product(db.Model):
    __tablename__ = "products"

    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(32), unique=True, nullable=False)
    name = db.Column(db.String(120), nullable=False)
    category = db.Column(db.String(60), nullable=False)
    price_cents = db.Column(db.Integer, nullable=False)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    updated_at = db.Column(db.DateTime, nullable=False, default=utcnow, onupdate=utcnow)

    lines = db.relationship("SaleLine", back_populates="product")

    def to_dict(self):
        return {
            "id": self.id,
            "code": self.code,
            "name": self.name,
            "category": self.category,
            "price_cents": self.price_cents,
            "is_active": self.is_active,
            "updated_at": self.updated_at.isoformat() + "Z" if self.updated_at else None,
        }


class Sale(db.Model):
    __tablename__ = "sales"

    id = db.Column(db.Integer, primary_key=True)
    receipt_no = db.Column(db.String(40), unique=True, nullable=False)
    sale_date = db.Column(db.String(10), nullable=False, index=True)
    hour = db.Column(db.Integer, nullable=False)
    payment_method = db.Column(db.String(32), nullable=False, default="card")
    total_cents = db.Column(db.Integer, nullable=False)
    tax_cents = db.Column(db.Integer, nullable=False, default=0)
    discount_cents = db.Column(db.Integer, nullable=False, default=0)

    lines = db.relationship("SaleLine", back_populates="sale", cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "receipt_no": self.receipt_no,
            "sale_date": self.sale_date,
            "hour": self.hour,
            "payment_method": self.payment_method,
            "total_cents": self.total_cents,
            "tax_cents": self.tax_cents,
            "discount_cents": self.discount_cents,
            "lines": [line.to_dict() for line in sorted(self.lines, key=lambda l: l.id)],
        }


class SaleLine(db.Model):
    __tablename__ = "sale_lines"

    id = db.Column(db.Integer, primary_key=True)
    sale_id = db.Column(db.Integer, db.ForeignKey("sales.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id"), nullable=False, index=True)
    quantity = db.Column(db.Integer, nullable=False)
    unit_cents = db.Column(db.Integer, nullable=False)
    line_cents = db.Column(db.Integer, nullable=False)

    sale = db.relationship("Sale", back_populates="lines")
    product = db.relationship("Product", back_populates="lines")

    def to_dict(self):
        return {
            "id": self.id,
            "sale_id": self.sale_id,
            "product_id": self.product_id,
            "product": self.product.name if self.product else None,
            "category": self.product.category if self.product else None,
            "quantity": self.quantity,
            "unit_cents": self.unit_cents,
            "line_cents": self.line_cents,
        }


class InventorySnapshot(db.Model):
    __tablename__ = "inventory_snapshots"
    __table_args__ = (db.UniqueConstraint("snapshot_date", "ingredient_name", name="uq_inventory_day_item"),)

    id = db.Column(db.Integer, primary_key=True)
    snapshot_date = db.Column(db.String(10), nullable=False, index=True)
    ingredient_name = db.Column(db.String(120), nullable=False)
    category = db.Column(db.String(60), nullable=False)
    stock_qty = db.Column(db.Float, nullable=False)
    par_level = db.Column(db.Float, nullable=False)
    unit_cost_cents = db.Column(db.Integer, nullable=False)

    @property
    def below_par(self):
        return self.stock_qty < self.par_level

    @property
    def shortfall_qty(self):
        return round(max(0.0, self.par_level - self.stock_qty), 2)

    @property
    def valuation_cents(self):
        return int(round(self.stock_qty * self.unit_cost_cents))

    def to_dict(self):
        return {
            "id": self.id,
            "snapshot_date": self.snapshot_date,
            "ingredient_name": self.ingredient_name,
            "category": self.category,
            "stock_qty": self.stock_qty,
            "par_level": self.par_level,
            "unit_cost_cents": self.unit_cost_cents,
            "below_par": self.below_par,
            "shortfall_qty": self.shortfall_qty,
            "valuation_cents": self.valuation_cents,
        }
