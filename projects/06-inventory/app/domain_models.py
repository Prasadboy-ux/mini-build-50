"""Mill & Stock — suppliers, ingredients, stock ledger and purchase models."""
from datetime import date

from .core_models import utcnow
from .extensions import db


class Supplier(db.Model):
    __tablename__ = "suppliers"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), unique=True, nullable=False)
    contact = db.Column(db.String(120), nullable=False, default="")
    email = db.Column(db.String(255), nullable=False, default="")
    lead_days = db.Column(db.Integer, nullable=False, default=3)
    is_active = db.Column(db.Boolean, nullable=False, default=True)

    ingredients = db.relationship("Ingredient", back_populates="supplier")
    purchases = db.relationship("Purchase", back_populates="supplier")

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "contact": self.contact,
            "email": self.email,
            "lead_days": self.lead_days,
            "is_active": self.is_active,
        }


class Ingredient(db.Model):
    __tablename__ = "ingredients"

    id = db.Column(db.Integer, primary_key=True)
    sku = db.Column(db.String(32), unique=True, nullable=False, index=True)
    name = db.Column(db.String(120), nullable=False)
    category = db.Column(db.String(40), nullable=False)
    unit = db.Column(db.String(24), nullable=False)
    current_qty = db.Column(db.Float, nullable=False, default=0.0)
    par_level = db.Column(db.Float, nullable=False, default=0.0)
    unit_cost_cents = db.Column(db.Integer, nullable=False, default=0)
    supplier_id = db.Column(db.Integer, db.ForeignKey("suppliers.id"), nullable=True, index=True)
    is_active = db.Column(db.Boolean, nullable=False, default=True)

    supplier = db.relationship("Supplier", back_populates="ingredients")
    movements = db.relationship("StockMovement", back_populates="ingredient")

    def valuation_cents(self):
        return int(round(self.current_qty * self.unit_cost_cents))

    def status_info(self):
        """Derive alert state strictly from on-hand quantity vs par level."""
        if self.current_qty <= 0:
            status, is_low = "out", True
        elif self.par_level > 0 and self.current_qty < self.par_level * 0.5:
            status, is_low = "critical", True
        elif self.current_qty < self.par_level:
            status, is_low = "low", True
        else:
            status, is_low = "ok", False
        pct = (self.current_qty / self.par_level * 100) if self.par_level > 0 else (100 if self.current_qty > 0 else 0)
        return {
            "status": status,
            "is_low": is_low,
            "par_pct": round(min(pct, 100), 1),
            "deficit": round(max(self.par_level - self.current_qty, 0), 3),
        }

    def to_dict(self):
        data = {c.name: getattr(self, c.name) for c in self.__table__.columns}
        data["current_qty"] = round(float(self.current_qty), 3)
        data["par_level"] = round(float(self.par_level), 3)
        data["supplier_name"] = self.supplier.name if self.supplier else None
        data["valuation_cents"] = self.valuation_cents()
        data.update(self.status_info())
        return data


class StockMovement(db.Model):
    __tablename__ = "stock_movements"

    id = db.Column(db.Integer, primary_key=True)
    ingredient_id = db.Column(db.Integer, db.ForeignKey("ingredients.id"), nullable=False, index=True)
    kind = db.Column(db.String(12), nullable=False)  # in | out | adjust
    quantity = db.Column(db.Float, nullable=False)  # signed delta applied to on-hand
    reason = db.Column(db.String(200), nullable=False, default="")
    reference = db.Column(db.String(80), nullable=False, default="")
    created_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    ingredient = db.relationship("Ingredient", back_populates="movements")
    actor = db.relationship("User")

    def to_dict(self):
        return {
            "id": self.id,
            "ingredient_id": self.ingredient_id,
            "sku": self.ingredient.sku if self.ingredient else None,
            "ingredient_name": self.ingredient.name if self.ingredient else None,
            "unit": self.ingredient.unit if self.ingredient else None,
            "kind": self.kind,
            "quantity": round(float(self.quantity), 3),
            "reason": self.reason,
            "reference": self.reference,
            "created_by": self.created_by,
            "created_by_name": self.actor.name if self.actor else "System",
            "created_at": self.created_at.isoformat() + "Z",
        }


class Purchase(db.Model):
    __tablename__ = "purchases"

    id = db.Column(db.Integer, primary_key=True)
    po_number = db.Column(db.String(40), unique=True, nullable=False, index=True)
    supplier_id = db.Column(db.Integer, db.ForeignKey("suppliers.id"), nullable=False, index=True)
    ordered_date = db.Column(db.Date, nullable=False, default=date.today)
    status = db.Column(db.String(16), nullable=False, default="ordered")  # ordered | received | cancelled
    total_cents = db.Column(db.Integer, nullable=False, default=0)
    notes = db.Column(db.String(1000), nullable=False, default="")

    supplier = db.relationship("Supplier", back_populates="purchases")
    items = db.relationship("PurchaseItem", back_populates="purchase",
                            cascade="all, delete-orphan", order_by="PurchaseItem.id")

    def to_dict(self):
        return {
            "id": self.id,
            "po_number": self.po_number,
            "supplier_id": self.supplier_id,
            "supplier_name": self.supplier.name if self.supplier else None,
            "ordered_date": self.ordered_date.isoformat() if isinstance(self.ordered_date, date) else str(self.ordered_date),
            "status": self.status,
            "total_cents": self.total_cents,
            "notes": self.notes,
            "items": [item.to_dict() for item in self.items],
        }


class PurchaseItem(db.Model):
    __tablename__ = "purchase_items"

    id = db.Column(db.Integer, primary_key=True)
    purchase_id = db.Column(db.Integer, db.ForeignKey("purchases.id"), nullable=False, index=True)
    ingredient_id = db.Column(db.Integer, db.ForeignKey("ingredients.id"), nullable=False, index=True)
    quantity = db.Column(db.Float, nullable=False)
    unit_cost_cents = db.Column(db.Integer, nullable=False)

    purchase = db.relationship("Purchase", back_populates="items")
    ingredient = db.relationship("Ingredient")

    def to_dict(self):
        return {
            "id": self.id,
            "purchase_id": self.purchase_id,
            "ingredient_id": self.ingredient_id,
            "sku": self.ingredient.sku if self.ingredient else None,
            "ingredient_name": self.ingredient.name if self.ingredient else None,
            "unit": self.ingredient.unit if self.ingredient else None,
            "quantity": round(float(self.quantity), 3),
            "unit_cost_cents": self.unit_cost_cents,
            "line_cents": int(round(self.quantity * self.unit_cost_cents)),
        }
