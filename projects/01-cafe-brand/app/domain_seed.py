"""Idempotent demo content for Aurelia Coffee House."""
from .domain_models import GalleryItem, Inquiry, MenuHighlight, PageSection


def seed_domain():
    count = 0
    sections = [
        ("story", "CHAPTER ONE · THE STORY", "A room made for unhurried mornings.",
         "Aurelia began with a single drum roaster and a belief that coffee deserves time. We source seasonal lots, bake at first light, and keep the room quiet enough to hear the espresso pull.",
         "cafe-interior.jpg", 1),
        ("craft", "CHAPTER TWO · THE CRAFT", "Small batches, signed for the season.",
         "Every lot is roasted in twelve-kilo batches, rested for 48 hours, and dialled in each morning. Our bar team records every extraction so the cup tastes the same on a Tuesday in November as it does in June.",
         "pour-over.jpg", 2),
        ("visit", "CHAPTER THREE · FIND US", "Harlow Street, from seven until four.",
         "Find us at 42 Harlow Street, Portland. Walk-ins are always welcome; the window bar is first-come, first-served. Private mornings can be arranged through the inquiry desk below.",
         "espresso-bar.jpg", 3),
    ]
    for key, eyebrow, title, body, image, order in sections:
        if not PageSection.query.filter_by(key=key).first():
            db_add(PageSection(key=key, eyebrow=eyebrow, title=title, body=body, image=image, sort_order=order))
            count += 1

    highlights = [
        ("Single-Origin Espresso", "Bar", "Stone fruit, cacao nib, long caramel finish.", 450, True, 1),
        ("Velvet Flat White", "Bar", "Double ristretto, micro-foamed oat or whole milk.", 550, True, 2),
        ("Brown Butter Croissant", "Bakery", "Laminated over two days, finished with sea salt.", 475, True, 3),
        ("Seasonal V60", "Filter", "Rotating single origin brewed to order at the pour bar.", 600, False, 4),
        ("Cardamom Morning Bun", "Bakery", "Citrus zest, crushed cardamom, warm from the oven.", 525, False, 5),
        ("250g House Beans", "Retail", "Roasted twice weekly; whole bean or ground to order.", 1900, False, 6),
    ]
    for name, category, description, price, featured, order in highlights:
        if not MenuHighlight.query.filter_by(name=name).first():
            db_add(MenuHighlight(name=name, category=category, description=description,
                                 price_cents=price, is_featured=featured, sort_order=order))
            count += 1

    gallery = [
        ("First light", "The bar before the city wakes.", "hero-espresso.jpg", 1),
        ("The pour bar", "Hands on the kettle, every morning.", "pour-over.jpg", 2),
        ("Morning bake", "Pastries straight from the deck oven.", "pastry.jpg", 3),
        ("A quiet corner", "Window light and unhurried conversation.", "cafe-interior.jpg", 4),
    ]
    for title, caption, image, order in gallery:
        if not GalleryItem.query.filter_by(title=title).first():
            db_add(GalleryItem(title=title, caption=caption, image=image, sort_order=order))
            count += 1

    if not Inquiry.query.first():
        db_add(Inquiry(name="Jordan Ellis", email="jordan@example.com", phone="5035550192",
                       topic="Private morning", message="Could we book a quiet Saturday morning for twelve guests?",
                       status="new"))
        count += 1
    return count


def db_add(obj):
    from .extensions import db
    db.session.add(obj)
