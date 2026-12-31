# 07 — Solstice Roast Club · Coffee Subscription

A specialty coffee subscription storefront for a **fictional** micro-roaster. Browse single origins, buy bags by size and grind, or build a recurring delivery plan and manage it afterward.

> **Simulation notice:** Coffees, origins, prices, shipping thresholds, orders and subscriptions are fictional. Checkout is a local simulation with no payment processing or fulfilment.

## Run locally

```bash
python -m http.server 8000
# http://localhost:8000/projects/07-subscription/
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Hero, coffee grid, plan builder, active plans, coffee modal, bag drawer, confirmation |
| `style.css` | Plum / parchment / brass palette, editorial product cards and dark builder section |
| `script.js` | Coffee catalogue, bag pricing, frequency discounts, validation, subscription actions, persistence |
| `README.md` | This guide |

## Features

- Single-origin and blend catalogue with tasting notes and origin specs
- Bag sizes (250g / 500g / 1kg) and grind options with live price updates
- Bag drawer with subtotal, simulated shipping ($4.50 under $40, otherwise free) and total
- Plan builder with weekly (10% off), bi-weekly (5% off) and monthly frequencies
- Live per-delivery and estimated monthly price preview
- Validated subscriber form and simulated checkout confirmation
- Pause/resume, skip next delivery, change frequency and cancel controls
- State persisted under `mb50-solstice-data`

## Calculations

`plan price = coffee price × bags × (1 − frequency discount)`. Bag checkout total adds $4.50 shipping when the subtotal is below $40 and above $0.

## Quality checks

Verified at all five QA viewports with zero horizontal overflow, broken images, console errors or failed requests. Bag math, checkout, live plan preview, creation, pause, skip and persistence were tested.

## Premium Edition (Flask + SQLite)

**Business Concept:** Recurring specialty coffee club with cadence pricing calculator, ownership-locked plans, billing invoices and fulfillment queue.  
**Technology Stack:** Python 3, Flask 3.1, Flask-SQLAlchemy, Flask-Migrate (Alembic), Flask-WTF (CSRF), SQLite, HTML5, CSS3, Vanilla ES6+ JavaScript, inline SVG.

### Full-Stack Feature Highlights
- Dynamic weekly/biweekly/monthly discount pricing, strict per-user plan ownership (`403` isolation), renewal billing, catalog admin.
- **Security Controls:** `scrypt` password hashes, `HttpOnly`/`SameSite=Lax` sessions, `Flask-WTF` CSRF tokens, rate limiting, strict CSP (`script-src 'self'`), security response headers, `/health/ready` probe, rotating file logs, and transactional DB rollback guards.
- **Preserved Static Build:** Original Volume One static demo remains accessible at [`/demo/index.html`](index.html) when served by Flask.

### Installation & Local Execution

```bash
cd projects/07-subscription
python -m pip install -r requirements.txt
cp .env.example .env   # optional overrides
python -m flask --app app db upgrade
python -m flask --app app seed
python app.py          # http://127.0.0.1:5107
```

**Production WSGI (`wsgi.py`):**
```bash
export FLASK_ENV=production
export MINIBUILD_SECRET_KEY="<random-32+-char-secret>"
export SESSION_COOKIE_SECURE=1
gunicorn --bind 127.0.0.1:5107 --workers 1 --threads 4 wsgi:application
```

### Environment Variables (`.env.example`)
| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `FLASK_ENV` | `development` | Selects `DevelopmentConfig`, `TestingConfig`, or `ProductionConfig` (`>=32`-char secret required) |
| `FLASK_DEBUG` | `0` | Keeps debugger disabled unless explicitly enabled locally (`1`) |
| `MINIBUILD_SECRET_KEY` | Dev fallback | Signing key (enforced `>=32` non-placeholder chars in production) |
| `DATABASE_URL` | `sqlite:///instance/07-subscription.db` | SQLAlchemy database URI |
| `SESSION_COOKIE_SECURE` | `0` (`1` in prod) | Requires HTTPS cookies and emits HSTS |
| `TRUSTED_HOSTS` | Unset | Optional comma-separated Host allowlist |

### Automated Testing (`12` Tests Passing)
```bash
cd projects/07-subscription
python -m pytest -q
```
Includes both functional domain unit suites (`tests/test_app.py`) and enterprise security/integrity checks (`tests/test_security_enterprise.py`).

### Screenshots
| Desktop (`1440×900`) | Mobile (`390×844`) | Workflow Highlight |
| :---: | :---: | :---: |
| ![Desktop](../../docs/screenshots/07-subscription/home-1440.png) | ![Mobile](../../docs/screenshots/07-subscription/mobile-390.png) | ![Workflow](../../docs/screenshots/07-subscription/plans-config-1440.png) |

### Known Limitations
- All café branding, prices, transactions, and customer data are fictional demonstration fixtures.
- Default SQLite database and in-process rate limiter assume a single WSGI worker (`--workers 1 --threads 4`); multi-worker deployments should switch `DATABASE_URL` to PostgreSQL and back rate limiting with Redis.
- Payment settlement, invoicing, and e-mail dispatch are simulated locally.
---

## Developer Credit

- **Created & Developed by P. Prasad**
- *"Designed, Built & Developed with passion by P. Prasad."*
