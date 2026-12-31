# 02 — Verde Kitchen & Coffee · Digital Menu & Ordering

A standalone digital ordering experience for a **fictional** plant-forward café. Shoppers filter a 12-item menu, customize drinks, apply a promo code, complete a simulated checkout and review persistent order history.

> **Simulation notice:** All products, prices, discounts, orders and confirmations are fictional. Checkout does not process payment or send email; orders are saved only in the browser's `localStorage`.

## Run locally

Open `index.html` directly, or serve the repository root:

```bash
python -m http.server 8000
# http://localhost:8000/projects/02-digital-menu/
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Menu grid, product customization modal, cart drawer, checkout modal, order history |
| `style.css` | Forest / sage / clay palette, responsive cards and drawer transitions |
| `script.js` | Product catalogue, filters, customization pricing, cart math, promo codes, persistence |
| `README.md` | This guide |

## Features

- 12 menu items across Coffee, Kitchen and Bakery with category filters
- Product modal with size, milk and extras affecting the live unit price
- Quantity controls, subtotal, 8.5% simulated tax and grand total
- Promo code `VERDE10` for 10% off the subtotal
- Checkout form validation and confirmation modal
- Order history persisted under `mb50-verde-orders` in `localStorage`
- Modal focus/overlay close, Escape key handling and `prefers-reduced-motion` support

## Calculations

`subtotal = Σ (unit price + extras) × qty` → `discount = 10% of subtotal when VERDE10 is applied` → `tax = 8.5% × (subtotal − discount)` → `grand = subtotal − discount + tax`.

## Quality checks

Verified at all five QA viewports with zero horizontal overflow, broken images, console errors or failed requests. Customization, cart math, promo discount, checkout confirmation and order persistence across reload were tested.

## Premium Edition (Flask + SQLite)

**Business Concept:** Full-stack digital café storefront with customizable drink modifiers, authoritative cent math, order tracking and kitchen desk.  
**Technology Stack:** Python 3, Flask 3.1, Flask-SQLAlchemy, Flask-Migrate (Alembic), Flask-WTF (CSRF), SQLite, HTML5, CSS3, Vanilla ES6+ JavaScript, inline SVG.

### Full-Stack Feature Highlights
- Live catalog search, option groups/modifiers, server subtotal & 8.5% tax math, PII-redacted public order tracking, kitchen order state updates.
- **Security Controls:** `scrypt` password hashes, `HttpOnly`/`SameSite=Lax` sessions, `Flask-WTF` CSRF tokens, rate limiting, strict CSP (`script-src 'self'`), security response headers, `/health/ready` probe, rotating file logs, and transactional DB rollback guards.
- **Preserved Static Build:** Original Volume One static demo remains accessible at [`/demo/index.html`](index.html) when served by Flask.

### Installation & Local Execution

```bash
cd projects/02-digital-menu
python -m pip install -r requirements.txt
cp .env.example .env   # optional overrides
python -m flask --app app db upgrade
python -m flask --app app seed
python app.py          # http://127.0.0.1:5102
```

**Production WSGI (`wsgi.py`):**
```bash
export FLASK_ENV=production
export MINIBUILD_SECRET_KEY="<random-32+-char-secret>"
export SESSION_COOKIE_SECURE=1
gunicorn --bind 127.0.0.1:5102 --workers 1 --threads 4 wsgi:application
```

### Environment Variables (`.env.example`)
| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `FLASK_ENV` | `development` | Selects `DevelopmentConfig`, `TestingConfig`, or `ProductionConfig` (`>=32`-char secret required) |
| `FLASK_DEBUG` | `0` | Keeps debugger disabled unless explicitly enabled locally (`1`) |
| `MINIBUILD_SECRET_KEY` | Dev fallback | Signing key (enforced `>=32` non-placeholder chars in production) |
| `DATABASE_URL` | `sqlite:///instance/02-digital-menu.db` | SQLAlchemy database URI |
| `SESSION_COOKIE_SECURE` | `0` (`1` in prod) | Requires HTTPS cookies and emits HSTS |
| `TRUSTED_HOSTS` | Unset | Optional comma-separated Host allowlist |

### Automated Testing (`30` Tests Passing)
```bash
cd projects/02-digital-menu
python -m pytest -q
```
Includes both functional domain unit suites (`tests/test_app.py`) and enterprise security/integrity checks (`tests/test_security_enterprise.py`).

### Screenshots
| Desktop (`1440×900`) | Mobile (`390×844`) | Workflow Highlight |
| :---: | :---: | :---: |
| ![Desktop](../../docs/screenshots/02-digital-menu/home-1440.png) | ![Mobile](../../docs/screenshots/02-digital-menu/mobile-390.png) | ![Workflow](../../docs/screenshots/02-digital-menu/order-tracker-1440.png) |

### Known Limitations
- All café branding, prices, transactions, and customer data are fictional demonstration fixtures.
- Default SQLite database and in-process rate limiter assume a single WSGI worker (`--workers 1 --threads 4`); multi-worker deployments should switch `DATABASE_URL` to PostgreSQL and back rate limiting with Redis.
- Payment settlement, invoicing, and e-mail dispatch are simulated locally.
---

## Developer Credit

- **Created & Developed by P. Prasad**
- *"Designed, Built & Developed with passion by P. Prasad."*
