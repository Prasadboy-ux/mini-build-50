# 05 — Counter OS · Café Point of Sale

A keyboard-friendly point-of-sale terminal for a **fictional** café flagship. Designed for a fast counter workflow: search or tap products, apply a discount, choose a payment method and issue a simulated receipt.

> **Simulation notice:** Counter OS, its SKUs, prices, discounts, receipts and shift totals are fictional. No payment is processed and no printer job is sent (the print button opens the browser print dialog for the receipt view).

## Run locally

```bash
python -m http.server 8000
# http://localhost:8000/projects/05-pos/
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Sidebar navigation, product grid, till, discount controls, receipt overlay, order history |
| `style.css` | Charcoal / lime high-contrast operational UI, responsive till layout |
| `script.js` | 18-product catalogue, search & category filters, cart math, discounts, receipts, persistence |
| `README.md` | This guide |

## Features

- 18 products with SKU labels and category filters
- Press `/` anywhere to focus product search and `Enter` to add the highlighted item
- Tap-to-add tiles, quantity increment/decrement and clear till
- Discount codes: `STAFF20` (20%), `LOYAL5` (5%), `MORNING10` (10%)
- 8.5% tax applied to the discounted subtotal
- Payment method selector and simulated receipt with print support
- Shift sales KPIs and completed-order history saved under `mb50-counter-orders`

## Calculations

`discounted = subtotal × (1 − discountRate)` → `tax = discounted × 0.085` → `total = discounted + tax`.

## Quality checks

Verified at all five QA viewports with zero horizontal overflow, broken images, console errors or failed requests. Product addition, discount math, total parity with the receipt, history switching and persistence were tested.

## Premium Edition (Flask + SQLite)

**Business Concept:** Operator point-of-sale register with keyboard navigation, promo codes, itemized receipts, voids and CSV closing exports.  
**Technology Stack:** Python 3, Flask 3.1, Flask-SQLAlchemy, Flask-Migrate (Alembic), Flask-WTF (CSRF), SQLite, HTML5, CSS3, Vanilla ES6+ JavaScript, inline SVG.

### Full-Stack Feature Highlights
- Keyboard `/` product search, clickable promo chips (`STAFF20`, `MORNING10`, `LOYAL5`), half-up tax rounding, void handling, formula-safe CSV export.
- **Security Controls:** `scrypt` password hashes, `HttpOnly`/`SameSite=Lax` sessions, `Flask-WTF` CSRF tokens, rate limiting, strict CSP (`script-src 'self'`), security response headers, `/health/ready` probe, rotating file logs, and transactional DB rollback guards.
- **Preserved Static Build:** Original Volume One static demo remains accessible at [`/demo/index.html`](index.html) when served by Flask.

### Installation & Local Execution

```bash
cd projects/05-pos
python -m pip install -r requirements.txt
cp .env.example .env   # optional overrides
python -m flask --app app db upgrade
python -m flask --app app seed
python app.py          # http://127.0.0.1:5105
```

**Production WSGI (`wsgi.py`):**
```bash
export FLASK_ENV=production
export MINIBUILD_SECRET_KEY="<random-32+-char-secret>"
export SESSION_COOKIE_SECURE=1
gunicorn --bind 127.0.0.1:5105 --workers 1 --threads 4 wsgi:application
```

### Environment Variables (`.env.example`)
| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `FLASK_ENV` | `development` | Selects `DevelopmentConfig`, `TestingConfig`, or `ProductionConfig` (`>=32`-char secret required) |
| `FLASK_DEBUG` | `0` | Keeps debugger disabled unless explicitly enabled locally (`1`) |
| `MINIBUILD_SECRET_KEY` | Dev fallback | Signing key (enforced `>=32` non-placeholder chars in production) |
| `DATABASE_URL` | `sqlite:///instance/05-pos.db` | SQLAlchemy database URI |
| `SESSION_COOKIE_SECURE` | `0` (`1` in prod) | Requires HTTPS cookies and emits HSTS |
| `TRUSTED_HOSTS` | Unset | Optional comma-separated Host allowlist |

### Automated Testing (`26` Tests Passing)
```bash
cd projects/05-pos
python -m pytest -q
```
Includes both functional domain unit suites (`tests/test_app.py`) and enterprise security/integrity checks (`tests/test_security_enterprise.py`).

### Screenshots
| Desktop (`1440×900`) | Mobile (`390×844`) | Workflow Highlight |
| :---: | :---: | :---: |
| ![Desktop](../../docs/screenshots/05-pos/home-1440.png) | ![Mobile](../../docs/screenshots/05-pos/mobile-390.png) | ![Workflow](../../docs/screenshots/05-pos/staff-pos-1440.png) |

### Known Limitations
- All café branding, prices, transactions, and customer data are fictional demonstration fixtures.
- Default SQLite database and in-process rate limiter assume a single WSGI worker (`--workers 1 --threads 4`); multi-worker deployments should switch `DATABASE_URL` to PostgreSQL and back rate limiting with Redis.
- Payment settlement, invoicing, and e-mail dispatch are simulated locally.
---

## Developer Credit

- **Created & Developed by P. Prasad**
- *"Designed, Built & Developed with passion by P. Prasad."*
