# 06 — Mill & Stock · Inventory Management

A back-of-house stock ledger for a **fictional** café. Tracks 24 ingredients against par levels, surfaces reorder alerts, records stock movements, lists approved suppliers and exports the ledger as CSV.

> **Simulation notice:** All SKUs, stock quantities, unit costs, suppliers and movements are fictional sample data saved in `localStorage`. No supplier system or database is connected.

## Run locally

```bash
python -m http.server 8000
# http://localhost:8000/projects/06-inventory/
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Masthead KPIs, ingredient table, low-stock alerts, suppliers, movement ledger, adjustment modal |
| `style.css` | Steel blue / kraft / orange industrial palette, data-dense responsive tables |
| `script.js` | Inventory model, filters, stock-in/out validation, KPI updates, CSV generation, persistence |
| `README.md` | This guide |

## Features

- 24 ingredients across Coffee, Dairy, Bakery, Pantry, Produce and Packaging
- Live KPIs: active SKUs, low-stock count, estimated stock value and supplier count
- Search by ingredient/supplier plus category and status filters
- Low-stock reorder cards with a one-click "Quick stock-in" action
- Stock movement modal validating positive quantities and preventing negative stock
- Full movement history and supplier directory with lead times
- CSV export of the current catalogue (`mill-and-stock-inventory.csv`)
- Reset demo data control; state persisted under `mb50-mill-stock`

## Calculations

`stock value = Σ (on hand × unit cost)`; an item is low when `stock < par`. A stock-in adds the entered quantity, a stock-out subtracts it and is rejected if it would drop below zero.

## Quality checks

Verified at all five QA viewports with zero horizontal overflow, broken images, console errors or failed requests. Alerts, quick stock-in, ledger updates, empty filter state, CSV download and reload persistence were tested.

## Premium Edition (Flask + SQLite)

**Business Concept:** Back-of-house ingredient inventory, supplier directory, purchase order receiving and par-level stock alert console.  
**Technology Stack:** Python 3, Flask 3.1, Flask-SQLAlchemy, Flask-Migrate (Alembic), Flask-WTF (CSRF), SQLite, HTML5, CSS3, Vanilla ES6+ JavaScript, inline SVG.

### Full-Stack Feature Highlights
- Real-time valuation, color-coded par bars, atomic negative-stock prevention, PO double-receive protection, formula-safe CSV ledger.
- **Security Controls:** `scrypt` password hashes, `HttpOnly`/`SameSite=Lax` sessions, `Flask-WTF` CSRF tokens, rate limiting, strict CSP (`script-src 'self'`), security response headers, `/health/ready` probe, rotating file logs, and transactional DB rollback guards.
- **Preserved Static Build:** Original Volume One static demo remains accessible at [`/demo/index.html`](index.html) when served by Flask.

### Installation & Local Execution

```bash
cd projects/06-inventory
python -m pip install -r requirements.txt
cp .env.example .env   # optional overrides
python -m flask --app app db upgrade
python -m flask --app app seed
python app.py          # http://127.0.0.1:5106
```

**Production WSGI (`wsgi.py`):**
```bash
export FLASK_ENV=production
export MINIBUILD_SECRET_KEY="<random-32+-char-secret>"
export SESSION_COOKIE_SECURE=1
gunicorn --bind 127.0.0.1:5106 --workers 1 --threads 4 wsgi:application
```

### Environment Variables (`.env.example`)
| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `FLASK_ENV` | `development` | Selects `DevelopmentConfig`, `TestingConfig`, or `ProductionConfig` (`>=32`-char secret required) |
| `FLASK_DEBUG` | `0` | Keeps debugger disabled unless explicitly enabled locally (`1`) |
| `MINIBUILD_SECRET_KEY` | Dev fallback | Signing key (enforced `>=32` non-placeholder chars in production) |
| `DATABASE_URL` | `sqlite:///instance/06-inventory.db` | SQLAlchemy database URI |
| `SESSION_COOKIE_SECURE` | `0` (`1` in prod) | Requires HTTPS cookies and emits HSTS |
| `TRUSTED_HOSTS` | Unset | Optional comma-separated Host allowlist |

### Automated Testing (`22` Tests Passing)
```bash
cd projects/06-inventory
python -m pytest -q
```
Includes both functional domain unit suites (`tests/test_app.py`) and enterprise security/integrity checks (`tests/test_security_enterprise.py`).

### Screenshots
| Desktop (`1440×900`) | Mobile (`390×844`) | Workflow Highlight |
| :---: | :---: | :---: |
| ![Desktop](../../docs/screenshots/06-inventory/home-1440.png) | ![Mobile](../../docs/screenshots/06-inventory/mobile-390.png) | ![Workflow](../../docs/screenshots/06-inventory/staff-ledger-1440.png) |

### Known Limitations
- All café branding, prices, transactions, and customer data are fictional demonstration fixtures.
- Default SQLite database and in-process rate limiter assume a single WSGI worker (`--workers 1 --threads 4`); multi-worker deployments should switch `DATABASE_URL` to PostgreSQL and back rate limiting with Redis.
- Payment settlement, invoicing, and e-mail dispatch are simulated locally.
---

## Developer Credit

- **Created & Developed by P. Prasad**
- *"Designed, Built & Developed with passion by P. Prasad."*
