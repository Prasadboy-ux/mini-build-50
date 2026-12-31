"""Idempotent menu and sample-order seed for Verde Kitchen & Coffee."""
from .domain_models import (
    Category,
    ModifierGroup,
    ModifierOption,
    Order,
    OrderItem,
    OrderItemModifier,
    Product,
)
from .extensions import db
from .routes import compute_tax


def _find_or_add(model, **kwargs):
    obj = model.query.filter_by(**kwargs).first()
    if obj is None:
        obj = model(**kwargs)
        db.session.add(obj)
        db.session.flush()
    return obj


def _group(product, name, required, max_select, sort_order, options):
    group = _find_or_add(ModifierGroup, product_id=product.id, name=name)
    group.required = required
    group.max_select = max_select
    group.sort_order = sort_order
    db.session.flush()
    for index, (opt_name, price) in enumerate(options):
        option = _find_or_add(ModifierOption, group_id=group.id, name=opt_name)
        option.price_cents = price
        option.sort_order = index
    db.session.flush()
    return group


def _order(code, name, email, status, notes, lines):
    if Order.query.filter_by(code=code).first():
        return None
    subtotal = sum((base + sum(opt[1] for opt in opts)) * qty for _, base, qty, opts in lines)
    tax = compute_tax(subtotal)
    order = Order(code=code, customer_name=name, customer_email=email, status=status,
                  subtotal_cents=subtotal, tax_cents=tax, total_cents=subtotal + tax, notes=notes)
    db.session.add(order)
    db.session.flush()
    for product_name, base, qty, opts in lines:
        product = Product.query.filter_by(name=product_name).first()
        item = OrderItem(order_id=order.id, product_id=product.id if product else None,
                         product_name=product_name, unit_price_cents=base + sum(o[1] for o in opts),
                         quantity=qty)
        db.session.add(item)
        db.session.flush()
        for opt_name, price in opts:
            option = (db.session.query(ModifierOption)
                      .join(ModifierGroup)
                      .filter(ModifierGroup.product_id == product.id, ModifierOption.name == opt_name)
                      .first()) if product else None
            db.session.add(OrderItemModifier(order_item_id=item.id,
                                             option_id=option.id if option else None,
                                             name=opt_name, price_cents=price))
    return order


def seed_domain():
    """Populate categories, products, modifier groups/options and sample orders (idempotent)."""
    categories = [
        ("Coffee Bar", "Seasonal espresso, slow filter and cold coffee.", 1),
        ("Kitchen", "Plant-forward plates built around the morning harvest.", 2),
        ("Bakery", "Laminated pastries and small bakes from our deck oven.", 3),
    ]
    for name, description, order in categories:
        _find_or_add(Category, name=name, description=description, sort_order=order)

    cat = {c.name: c for c in Category.query.all()}
    products = [
        ("Verde Flat White", "Coffee Bar", "Double ristretto, silky micro-foam, finished with a pinch of sea salt.", 560, "latte-art.jpg", 1),
        ("Garden Matcha Latte", "Coffee Bar", "Ceremonial Uji matcha whisked to order over chilled or steamed milk.", 620, "iced-latte.jpg", 2),
        ("Cold Brew Tonic", "Coffee Bar", "18-hour steep, sparkling tonic and a bright twist of citrus.", 590, "coffee-cup.jpg", 3),
        ("Charred Broccolini Toast", "Kitchen", "Sourdough, blistered broccolini, lemon tahini and toasted hemp.", 1180, "brunch-table.jpg", 4),
        ("Green Goddess Grain Bowl", "Kitchen", "Warm farro, herbs, cucumber, snap peas and green goddess dressing.", 1450, "catering.jpg", 5),
        ("Heirloom Tomato Tartine", "Kitchen", "Grilled country bread, market tomatoes, basil and cold-pressed olive oil.", 1120, "cafe-bar.jpg", 6),
        ("Cardamom Morning Bun", "Bakery", "Two-day laminated dough, crushed cardamom and orange zest.", 480, "pastry.jpg", 7),
        ("Brown Butter Scone", "Bakery", "Flaky, nutty and served warm with a spoon of seasonal preserve.", 450, "coffee-flatlay.jpg", 8),
    ]
    for name, category, description, price, image, order in products:
        _find_or_add(Product, name=name, category_id=cat[category].id, description=description,
                     price_cents=price, image=image, is_available=True, sort_order=order)
    prod = {p.name: p for p in Product.query.all()}

    milk = [("Whole milk", 0), ("Oat milk", 75), ("Almond milk", 75)]
    extra_coffee = [("Extra shot", 125), ("Vanilla syrup", 60), ("Cinnamon dust", 0)]
    _group(prod["Verde Flat White"], "Milk choice", True, 1, 1, milk)
    _group(prod["Verde Flat White"], "Extras", False, 2, 2, extra_coffee)
    _group(prod["Garden Matcha Latte"], "Milk choice", True, 1, 1,
           [("Whole milk", 0), ("Oat milk", 75), ("Soy milk", 75)])
    _group(prod["Garden Matcha Latte"], "Extras", False, 2, 2,
           [("Extra matcha", 150), ("Wildflower honey", 50)])
    _group(prod["Cold Brew Tonic"], "Extras", False, 2, 1,
           [("Orange peel", 0), ("Extra cold brew", 125)])
    _group(prod["Charred Broccolini Toast"], "Add-ons", False, 2, 1,
           [("Poached egg", 250), ("Whipped ricotta", 200), ("Chilli oil", 0)])
    _group(prod["Green Goddess Grain Bowl"], "Add-ons", False, 2, 1,
           [("Avocado", 300), ("Grilled chicken", 400), ("Toasted seeds", 100)])
    _group(prod["Heirloom Tomato Tartine"], "Add-ons", False, 2, 1,
           [("Burrata", 350), ("Basil oil", 0)])
    _group(prod["Brown Butter Scone"], "Spreads", False, 2, 1,
           [("Clotted cream", 150), ("Berry jam", 100)])

    orders = [
        _order("VER-1001", "Maya Chen", "maya@example.com", "new", "Oat milk, please. Pickup at the counter.", [
            ("Verde Flat White", 560, 2, [("Oat milk", 75)]),
            ("Cardamom Morning Bun", 480, 1, []),
        ]),
        _order("VER-1002", "Theo Patel", "theo@example.com", "preparing", "", [
            ("Green Goddess Grain Bowl", 1450, 1, [("Avocado", 300)]),
            ("Cold Brew Tonic", 590, 1, [("Orange peel", 0)]),
        ]),
        _order("VER-1003", "Nora Berg", "nora@example.com", "ready", "Extra hot if possible.", [
            ("Garden Matcha Latte", 620, 1, [("Whole milk", 0), ("Wildflower honey", 50)]),
            ("Charred Broccolini Toast", 1180, 1, [("Poached egg", 250)]),
        ]),
    ]
    return sum(1 for o in orders if o is not None)
