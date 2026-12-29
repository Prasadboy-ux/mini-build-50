"""Solstice Roast Club subscription, billing and fulfilment models."""
from .core_models import utcnow
from .extensions import db


def _iso(value):
    return value.isoformat() + "Z" if hasattr(value, "isoformat") else value


class CoffeeProduct(db.Model):
    __tablename__ = "coffee_products"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), unique=True, nullable=False)
    origin = db.Column(db.String(120), nullable=False)
    notes = db.Column(db.String(300), nullable=False)
    bag_size_g = db.Column(db.Integer, nullable=False)
    price_cents = db.Column(db.Integer, nullable=False)
    image = db.Column(db.String(120), nullable=False)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    sort_order = db.Column(db.Integer, nullable=False, default=0)

    def to_dict(self):
        return {c.name: getattr(self, c.name) for c in self.__table__.columns}


class Plan(db.Model):
    __tablename__ = "plans"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(80), unique=True, nullable=False)
    cadence_days = db.Column(db.Integer, nullable=False)
    discount_percent = db.Column(db.Float, nullable=False)
    description = db.Column(db.String(240), nullable=False)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    sort_order = db.Column(db.Integer, nullable=False, default=0)

    def to_dict(self):
        return {c.name: getattr(self, c.name) for c in self.__table__.columns}


class Subscription(db.Model):
    __tablename__ = "subscriptions"
    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(32), unique=True, nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    product_id = db.Column(db.Integer, db.ForeignKey("coffee_products.id"), nullable=False, index=True)
    plan_id = db.Column(db.Integer, db.ForeignKey("plans.id"), nullable=False, index=True)
    grind = db.Column(db.String(16), nullable=False)
    quantity = db.Column(db.Integer, nullable=False, default=1)
    status = db.Column(db.String(16), nullable=False, default="active", index=True)
    started_at = db.Column(db.DateTime, nullable=False, default=utcnow)
    next_billing_date = db.Column(db.String(10), nullable=False)
    cancelled_at = db.Column(db.DateTime, nullable=True)

    user = db.relationship("User")
    product = db.relationship("CoffeeProduct")
    plan = db.relationship("Plan")
    invoices = db.relationship("Invoice", backref="subscription", cascade="all, delete-orphan",
                               order_by="Invoice.id")
    orders = db.relationship("Order", backref="subscription", cascade="all, delete-orphan",
                             order_by="Order.id")

    def to_dict(self, detail=False):
        data = {c.name: _iso(getattr(self, c.name)) for c in self.__table__.columns}
        if detail:
            data["member"] = ({"id": self.user.id, "name": self.user.name, "email": self.user.email}
                              if self.user else None)
            data["product"] = self.product.to_dict() if self.product else None
            data["plan"] = self.plan.to_dict() if self.plan else None
            data["invoices"] = [i.to_dict() for i in self.invoices]
            data["orders"] = [o.to_dict() for o in self.orders]
        return data


class Invoice(db.Model):
    __tablename__ = "invoices"
    id = db.Column(db.Integer, primary_key=True)
    invoice_no = db.Column(db.String(32), unique=True, nullable=False)
    subscription_id = db.Column(db.Integer, db.ForeignKey("subscriptions.id"), nullable=False, index=True)
    amount_cents = db.Column(db.Integer, nullable=False)
    period_start = db.Column(db.String(10), nullable=False)
    period_end = db.Column(db.String(10), nullable=False)
    status = db.Column(db.String(16), nullable=False, default="paid")
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    def to_dict(self):
        return {c.name: _iso(getattr(self, c.name)) for c in self.__table__.columns}


class Order(db.Model):
    __tablename__ = "orders"
    id = db.Column(db.Integer, primary_key=True)
    order_no = db.Column(db.String(32), unique=True, nullable=False)
    invoice_id = db.Column(db.Integer, db.ForeignKey("invoices.id"), nullable=False, index=True)
    subscription_id = db.Column(db.Integer, db.ForeignKey("subscriptions.id"), nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    status = db.Column(db.String(16), nullable=False, default="scheduled")
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    def to_dict(self):
        return {c.name: _iso(getattr(self, c.name)) for c in self.__table__.columns}
