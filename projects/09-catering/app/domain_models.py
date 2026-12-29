"""Grand Table Catering — packages, add-ons, customers, quotes and stage audit trail."""
from .core_models import utcnow
from .extensions import db

ALLOWED_IMAGES = {
    "brunch-table.jpg", "catering.jpg", "event-hall.jpg", "pastry.jpg", "cafe-interior.jpg",
    "hero-espresso.jpg", "espresso-bar.jpg", "coffee-flatlay.jpg", "iced-latte.jpg",
    "coffee-cup.jpg", "coffee-roast.jpg", "pour-over.jpg", "coffee-beans.jpg",
    "workshop.jpg", "cafe-bar.jpg", "latte-art.jpg",
}

STAGES = ("enquiry", "quoted", "approved", "in_progress", "completed", "declined")

STAGE_TRANSITIONS = {
    "enquiry": ("quoted", "declined"),
    "quoted": ("approved", "declined"),
    "approved": ("in_progress", "declined"),
    "in_progress": ("completed",),
    "completed": (),
    "declined": (),
}


class Package(db.Model):
    __tablename__ = "packages"

    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(40), unique=True, nullable=False, index=True)
    name = db.Column(db.String(120), nullable=False)
    description = db.Column(db.Text, nullable=False, default="")
    per_guest_cents = db.Column(db.Integer, nullable=False)
    setup_cents = db.Column(db.Integer, nullable=False, default=0)
    min_guests = db.Column(db.Integer, nullable=False, default=10)
    max_guests = db.Column(db.Integer, nullable=False, default=200)
    image = db.Column(db.String(120), nullable=True)
    is_active = db.Column(db.Boolean, nullable=False, default=True)

    def to_dict(self):
        return {c.name: getattr(self, c.name) for c in self.__table__.columns}


class AddOn(db.Model):
    __tablename__ = "addons"

    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(40), unique=True, nullable=False, index=True)
    name = db.Column(db.String(120), nullable=False)
    price_cents = db.Column(db.Integer, nullable=False)
    pricing_mode = db.Column(db.String(16), nullable=False, default="per_guest")
    is_active = db.Column(db.Boolean, nullable=False, default=True)

    def to_dict(self):
        return {c.name: getattr(self, c.name) for c in self.__table__.columns}


class Customer(db.Model):
    __tablename__ = "customers"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    phone = db.Column(db.String(40), nullable=False, default="")
    company = db.Column(db.String(120), nullable=False, default="")
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    def to_dict(self):
        return {
            c.name: getattr(self, c.name).isoformat() + "Z" if c.name == "created_at" else getattr(self, c.name)
            for c in self.__table__.columns
        }


class Quote(db.Model):
    __tablename__ = "quotes"

    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(32), unique=True, nullable=False, index=True)
    customer_id = db.Column(db.Integer, db.ForeignKey("customers.id"), nullable=False, index=True)
    package_id = db.Column(db.Integer, db.ForeignKey("packages.id"), nullable=False, index=True)
    event_date = db.Column(db.String(10), nullable=False)
    guests = db.Column(db.Integer, nullable=False)
    notes = db.Column(db.Text, nullable=False, default="")
    stage = db.Column(db.String(24), nullable=False, default="enquiry")
    subtotal_cents = db.Column(db.Integer, nullable=False)
    setup_cents = db.Column(db.Integer, nullable=False)
    total_cents = db.Column(db.Integer, nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)
    updated_at = db.Column(db.DateTime, nullable=False, default=utcnow, onupdate=utcnow)

    customer = db.relationship("Customer")
    package = db.relationship("Package")
    items = db.relationship("QuoteItem", order_by="QuoteItem.id", cascade="all, delete-orphan",
                            backref="quote", lazy="joined")
    stage_logs = db.relationship("StageLog", order_by="StageLog.id", cascade="all, delete-orphan",
                                 backref="quote")

    def to_dict(self, include_details=False, include_pii=True):
        data = {
            "id": self.id,
            "code": self.code,
            "customer_id": self.customer_id if include_pii else None,
            "package_id": self.package_id,
            "event_date": self.event_date,
            "guests": self.guests,
            "notes": self.notes if include_pii else "",
            "stage": self.stage,
            "subtotal_cents": self.subtotal_cents,
            "setup_cents": self.setup_cents,
            "total_cents": self.total_cents,
            "created_at": self.created_at.isoformat() + "Z",
            "updated_at": self.updated_at.isoformat() + "Z",
            "customer": (self.customer.to_dict() if self.customer else None) if include_pii else None,
            "package": self.package.to_dict() if self.package else None,
            "allowed_transitions": list(STAGE_TRANSITIONS.get(self.stage, ())),
        }
        if include_details:
            data["line_items"] = [item.to_dict() for item in self.items]
            data["stage_logs"] = [log.to_dict() for log in self.stage_logs]
        return data


class QuoteItem(db.Model):
    __tablename__ = "quote_items"

    id = db.Column(db.Integer, primary_key=True)
    quote_id = db.Column(db.Integer, db.ForeignKey("quotes.id", ondelete="CASCADE"), nullable=False, index=True)
    addon_id = db.Column(db.Integer, db.ForeignKey("addons.id", ondelete="SET NULL"), nullable=True)
    kind = db.Column(db.String(16), nullable=False, default="addon")
    label = db.Column(db.String(180), nullable=False)
    quantity = db.Column(db.Integer, nullable=False)
    unit_cents = db.Column(db.Integer, nullable=False)
    line_cents = db.Column(db.Integer, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "quote_id": self.quote_id,
            "addon_id": self.addon_id,
            "kind": self.kind,
            "label": self.label,
            "quantity": self.quantity,
            "unit_cents": self.unit_cents,
            "line_cents": self.line_cents,
        }


class StageLog(db.Model):
    __tablename__ = "stage_logs"

    id = db.Column(db.Integer, primary_key=True)
    quote_id = db.Column(db.Integer, db.ForeignKey("quotes.id", ondelete="CASCADE"), nullable=False, index=True)
    from_stage = db.Column(db.String(24), nullable=True)
    to_stage = db.Column(db.String(24), nullable=False)
    note = db.Column(db.Text, nullable=False, default="")
    changed_by = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    changed_by_user = db.relationship("User")

    def to_dict(self):
        return {
            "id": self.id,
            "quote_id": self.quote_id,
            "from_stage": self.from_stage,
            "to_stage": self.to_stage,
            "note": self.note,
            "changed_by": self.changed_by,
            "changed_by_name": self.changed_by_user.name if self.changed_by_user else None,
            "created_at": self.created_at.isoformat() + "Z",
        }
