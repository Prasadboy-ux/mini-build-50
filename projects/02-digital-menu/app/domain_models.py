"""Verde Kitchen & Coffee — digital menu, modifiers and order models."""
from .core_models import utcnow
from .extensions import db

ORDER_STATUSES = ["new", "preparing", "ready", "completed", "cancelled"]
STATUS_LABELS = {
    "new": "Order received",
    "preparing": "In the kitchen",
    "ready": "Ready for pickup",
    "completed": "Completed",
    "cancelled": "Cancelled",
}
TIMELINE_STEPS = ["new", "preparing", "ready", "completed"]


def status_timeline(status):
    active_index = TIMELINE_STEPS.index(status) if status in TIMELINE_STEPS else (-1 if status == "cancelled" else 0)
    return [
        {"status": step, "label": STATUS_LABELS[step], "done": index <= active_index, "current": step == status}
        for index, step in enumerate(TIMELINE_STEPS)
    ]


def _columns_dict(obj, date_fields=("created_at",)):
    out = {}
    for column in obj.__table__.columns:
        value = getattr(obj, column.name)
        if column.name in date_fields and value is not None:
            value = value.isoformat() + "Z"
        out[column.name] = value
    return out


class Category(db.Model):
    __tablename__ = "categories"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(80), unique=True, nullable=False)
    description = db.Column(db.String(300), nullable=False, default="")
    sort_order = db.Column(db.Integer, nullable=False, default=0)
    products = db.relationship("Product", back_populates="category", order_by="Product.sort_order, Product.id")

    def to_dict(self):
        return _columns_dict(self)


class Product(db.Model):
    __tablename__ = "products"

    id = db.Column(db.Integer, primary_key=True)
    category_id = db.Column(db.Integer, db.ForeignKey("categories.id", ondelete="RESTRICT"), nullable=False, index=True)
    name = db.Column(db.String(120), nullable=False)
    description = db.Column(db.Text, nullable=False)
    price_cents = db.Column(db.Integer, nullable=False)
    image = db.Column(db.String(120), nullable=False, default="coffee-cup.jpg")
    is_available = db.Column(db.Boolean, nullable=False, default=True)
    sort_order = db.Column(db.Integer, nullable=False, default=0)

    category = db.relationship("Category", back_populates="products")
    modifier_groups = db.relationship(
        "ModifierGroup", back_populates="product", cascade="all, delete-orphan",
        order_by="ModifierGroup.sort_order, ModifierGroup.id",
    )
    order_items = db.relationship("OrderItem", back_populates="product")

    def to_dict(self):
        data = _columns_dict(self)
        data["category"] = self.category.name if self.category else None
        data["modifier_groups"] = [g.to_dict() for g in self.modifier_groups]
        return data


class ModifierGroup(db.Model):
    __tablename__ = "modifier_groups"

    id = db.Column(db.Integer, primary_key=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    name = db.Column(db.String(80), nullable=False)
    required = db.Column(db.Boolean, nullable=False, default=False)
    max_select = db.Column(db.Integer, nullable=False, default=1)
    sort_order = db.Column(db.Integer, nullable=False, default=0)

    product = db.relationship("Product", back_populates="modifier_groups")
    options = db.relationship(
        "ModifierOption", back_populates="group", cascade="all, delete-orphan",
        order_by="ModifierOption.sort_order, ModifierOption.id",
    )

    def to_dict(self):
        data = _columns_dict(self)
        data["options"] = [o.to_dict() for o in self.options]
        return data


class ModifierOption(db.Model):
    __tablename__ = "modifier_options"

    id = db.Column(db.Integer, primary_key=True)
    group_id = db.Column(db.Integer, db.ForeignKey("modifier_groups.id", ondelete="CASCADE"), nullable=False, index=True)
    name = db.Column(db.String(80), nullable=False)
    price_cents = db.Column(db.Integer, nullable=False, default=0)
    sort_order = db.Column(db.Integer, nullable=False, default=0)

    group = db.relationship("ModifierGroup", back_populates="options")
    order_modifiers = db.relationship("OrderItemModifier", back_populates="option")

    def to_dict(self):
        return _columns_dict(self)


class Order(db.Model):
    __tablename__ = "orders"

    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(24), unique=True, nullable=False, index=True)
    customer_name = db.Column(db.String(120), nullable=False)
    customer_email = db.Column(db.String(255), nullable=False)
    status = db.Column(db.String(24), nullable=False, default="new")
    subtotal_cents = db.Column(db.Integer, nullable=False)
    tax_cents = db.Column(db.Integer, nullable=False)
    total_cents = db.Column(db.Integer, nullable=False)
    notes = db.Column(db.Text, nullable=False, default="")
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)
    updated_at = db.Column(db.DateTime, nullable=False, default=utcnow, onupdate=utcnow)

    items = db.relationship("OrderItem", back_populates="order", cascade="all, delete-orphan",
                            order_by="OrderItem.id")

    def to_dict(self, include_pii=True):
        data = _columns_dict(self, date_fields=("created_at", "updated_at"))
        if not include_pii:
            data["customer_name"] = "Guest"
            data["customer_email"] = None
            data["notes"] = ""
        data["status_label"] = STATUS_LABELS.get(self.status, self.status)
        data["items"] = [item.to_dict() for item in self.items]
        data["timeline"] = status_timeline(self.status)
        return data


class OrderItem(db.Model):
    __tablename__ = "order_items"

    id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.Integer, db.ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id", ondelete="SET NULL"), nullable=True)
    product_name = db.Column(db.String(120), nullable=False)
    unit_price_cents = db.Column(db.Integer, nullable=False)
    quantity = db.Column(db.Integer, nullable=False)

    order = db.relationship("Order", back_populates="items")
    product = db.relationship("Product", back_populates="order_items")
    modifiers = db.relationship("OrderItemModifier", back_populates="item", cascade="all, delete-orphan",
                                order_by="OrderItemModifier.id")

    def to_dict(self):
        data = _columns_dict(self)
        data["line_total_cents"] = self.unit_price_cents * self.quantity
        data["modifiers"] = [m.to_dict() for m in self.modifiers]
        return data


class OrderItemModifier(db.Model):
    __tablename__ = "order_item_modifiers"

    id = db.Column(db.Integer, primary_key=True)
    order_item_id = db.Column(db.Integer, db.ForeignKey("order_items.id", ondelete="CASCADE"), nullable=False, index=True)
    option_id = db.Column(db.Integer, db.ForeignKey("modifier_options.id", ondelete="SET NULL"), nullable=True)
    name = db.Column(db.String(80), nullable=False)
    price_cents = db.Column(db.Integer, nullable=False)

    item = db.relationship("OrderItem", back_populates="modifiers")
    option = db.relationship("ModifierOption", back_populates="order_modifiers")

    def to_dict(self):
        return _columns_dict(self)
