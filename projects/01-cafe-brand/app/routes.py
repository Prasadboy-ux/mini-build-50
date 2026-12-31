"""Aurelia Coffee House — public content API and CMS admin endpoints."""
from flask import Blueprint

from .auth import roles_required
from .domain_models import GalleryItem, Inquiry, MenuHighlight, PageSection
from .extensions import db
from .security import api_error, csv_response, json_body, rate_limit, validate

api_bp = Blueprint("api", __name__, url_prefix="/api")

SECTION_SCHEMA = {
    "key": {"required": True, "type": "str", "min_len": 2, "max_len": 64},
    "eyebrow": {"required": True, "min_len": 2, "max_len": 120},
    "title": {"required": True, "min_len": 2, "max_len": 200},
    "body": {"required": True, "min_len": 10, "max_len": 4000},
    "image": {"max_len": 120, "default": None},
    "sort_order": {"type": "int", "min": 0, "max": 999, "default": 0},
    "is_published": {"type": "bool", "default": True},
}
HIGHLIGHT_SCHEMA = {
    "name": {"required": True, "min_len": 2, "max_len": 120},
    "category": {"required": True, "min_len": 2, "max_len": 60},
    "description": {"required": True, "min_len": 5, "max_len": 400},
    "price_cents": {"required": True, "type": "int", "min": 1, "max": 100000},
    "is_featured": {"type": "bool", "default": False},
    "sort_order": {"type": "int", "min": 0, "max": 999, "default": 0},
}
GALLERY_SCHEMA = {
    "title": {"required": True, "min_len": 2, "max_len": 120},
    "caption": {"required": True, "min_len": 5, "max_len": 240},
    "image": {"required": True, "min_len": 3, "max_len": 120},
    "sort_order": {"type": "int", "min": 0, "max": 999, "default": 0},
}
INQUIRY_SCHEMA = {
    "name": {"required": True, "min_len": 2, "max_len": 120},
    "email": {"required": True, "type": "email", "max_len": 255},
    "phone": {"max_len": 40, "default": ""},
    "topic": {"max_len": 80, "default": "General"},
    "message": {"required": True, "min_len": 10, "max_len": 3000},
}
ALLOWED_IMAGES = {"hero-espresso.jpg", "espresso-bar.jpg", "coffee-flatlay.jpg", "catering.jpg",
                  "iced-latte.jpg", "event-hall.jpg", "coffee-cup.jpg", "coffee-roast.jpg",
                  "pour-over.jpg", "cafe-interior.jpg", "coffee-beans.jpg", "workshop.jpg",
                  "brunch-table.jpg", "cafe-bar.jpg", "pastry.jpg", "latte-art.jpg"}


def check_image(value, field_errors):
    if value and value not in ALLOWED_IMAGES:
        field_errors["image"] = "Choose one of the available local photographs."
    if field_errors:
        from .security import ValidationError
        raise ValidationError(fields=field_errors)


@api_bp.get("/content")
def content():
    return {
        "sections": [s.to_dict() for s in PageSection.query.filter_by(is_published=True).order_by(PageSection.sort_order)],
        "highlights": [h.to_dict() for h in MenuHighlight.query.order_by(MenuHighlight.sort_order)],
        "gallery": [g.to_dict() for g in GalleryItem.query.order_by(GalleryItem.sort_order)],
    }


@api_bp.post("/inquiries")
@rate_limit(10, 60, "inquiries")
def create_inquiry():
    data = validate(json_body(), INQUIRY_SCHEMA)
    inquiry = Inquiry(**data, status="new")
    db.session.add(inquiry)
    db.session.commit()
    return {"message": "Thank you. Your inquiry has been recorded (simulated).", "inquiry": inquiry.to_dict()}, 201


@api_bp.get("/admin/inquiries")
@roles_required("admin", "staff")
def admin_inquiries():
    return {"items": [i.to_dict() for i in Inquiry.query.order_by(Inquiry.created_at.desc())]}


@api_bp.get("/admin/inquiries/export.csv")
@roles_required("admin", "staff")
def export_inquiries_csv():
    items = Inquiry.query.order_by(Inquiry.created_at.desc()).all()
    rows = [
        [i.id, i.created_at.isoformat() + "Z", i.name, i.email, i.phone or "", i.topic, i.status, i.message]
        for i in items
    ]
    return csv_response(
        ["ID", "Created UTC", "Name", "Email", "Phone", "Topic", "Status", "Message"],
        rows,
        "aurelia-inquiries.csv",
    )


@api_bp.patch("/admin/inquiries/<int:inquiry_id>")
@roles_required("admin", "staff")
def update_inquiry(inquiry_id):
    inquiry = db.session.get(Inquiry, inquiry_id)
    if not inquiry:
        return api_error(404, "not_found", "Inquiry not found.")
    data = validate(json_body(), {"status": {"required": True, "allowed": ["new", "contacted", "archived"]}})
    inquiry.status = data["status"]
    db.session.commit()
    return {"inquiry": inquiry.to_dict()}


@api_bp.get("/admin/content")
@roles_required("admin", "staff")
def admin_content():
    return {
        "sections": [s.to_dict() for s in PageSection.query.order_by(PageSection.sort_order)],
        "highlights": [h.to_dict() for h in MenuHighlight.query.order_by(MenuHighlight.sort_order)],
        "gallery": [g.to_dict() for g in GalleryItem.query.order_by(GalleryItem.sort_order)],
    }


@api_bp.post("/admin/sections")
@api_bp.put("/admin/sections/<int:item_id>")
@roles_required("admin")
def save_section(item_id=None):
    data = validate(json_body(), SECTION_SCHEMA)
    check_image(data.get("image"), {})
    section = db.session.get(PageSection, item_id) if item_id else PageSection()
    if item_id and not section:
        return api_error(404, "not_found", "Section not found.")
    if not item_id and PageSection.query.filter_by(key=data["key"]).first():
        return api_error(409, "duplicate_key", "A section with that key already exists.",
                         fields={"key": "Key must be unique."})
    for key, value in data.items():
        setattr(section, key, value)
    db.session.add(section)
    db.session.commit()
    return {"section": section.to_dict()}, (200 if item_id else 201)


@api_bp.delete("/admin/sections/<int:item_id>")
@roles_required("admin")
def delete_section(item_id):
    section = db.session.get(PageSection, item_id)
    if not section:
        return api_error(404, "not_found", "Section not found.")
    db.session.delete(section)
    db.session.commit()
    return {"ok": True}


@api_bp.post("/admin/highlights")
@api_bp.put("/admin/highlights/<int:item_id>")
@roles_required("admin")
def save_highlight(item_id=None):
    data = validate(json_body(), HIGHLIGHT_SCHEMA)
    item = db.session.get(MenuHighlight, item_id) if item_id else MenuHighlight()
    if item_id and not item:
        return api_error(404, "not_found", "Menu highlight not found.")
    for key, value in data.items():
        setattr(item, key, value)
    db.session.add(item)
    db.session.commit()
    return {"highlight": item.to_dict()}, (200 if item_id else 201)


@api_bp.delete("/admin/highlights/<int:item_id>")
@roles_required("admin")
def delete_highlight(item_id):
    item = db.session.get(MenuHighlight, item_id)
    if not item:
        return api_error(404, "not_found", "Menu highlight not found.")
    db.session.delete(item)
    db.session.commit()
    return {"ok": True}


@api_bp.post("/admin/gallery")
@api_bp.put("/admin/gallery/<int:item_id>")
@roles_required("admin")
def save_gallery(item_id=None):
    data = validate(json_body(), GALLERY_SCHEMA)
    if data["image"] not in ALLOWED_IMAGES:
        return api_error(400, "validation_error", "Choose an available photograph.",
                         fields={"image": "Not in the local image library."})
    item = db.session.get(GalleryItem, item_id) if item_id else GalleryItem()
    if item_id and not item:
        return api_error(404, "not_found", "Gallery item not found.")
    for key, value in data.items():
        setattr(item, key, value)
    db.session.add(item)
    db.session.commit()
    return {"gallery_item": item.to_dict()}, (200 if item_id else 201)


@api_bp.delete("/admin/gallery/<int:item_id>")
@roles_required("admin")
def delete_gallery(item_id):
    item = db.session.get(GalleryItem, item_id)
    if not item:
        return api_error(404, "not_found", "Gallery item not found.")
    db.session.delete(item)
    db.session.commit()
    return {"ok": True}
