# 09 — Grand Table Catering · Quotation Builder

A custom catering quotation tool for a **fictional** café hospitality service. Configures an event with package, guest count, service style and add-ons, then tracks simulated quotation requests through four stages.

> **Simulation notice:** Packages, per-guest prices, add-ons, totals and status stages are fictional. Submitting a request does not send email or contact a caterer; it is saved locally in `localStorage`.

## Run locally

```bash
python -m http.server 8000
# http://localhost:8000/projects/09-catering/
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Hero, package cards, quotation form, live estimate panel, request tracker, success overlay |
| `style.css` | Olive / bone / gold palette, split builder layout and responsive form grid |
| `script.js` | Four packages, add-ons, live itemized pricing, validation, status workflow, persistence |
| `README.md` | This guide |

## Features

- Four curated packages selectable from cards or the form dropdown
- Guest-count slider (10–200, step 5) with live per-guest and total cost
- Event type, service style and optional food & beverage add-ons
- Live itemized quotation lines and estimated total
- Validation for name, email and today-or-future event date
- Simulated request ID, success overlay and four-stage tracker (Request Received → Reviewing Details → Quote Sent → Confirmed)
- State persisted under `mb50-grand-table-requests`

## Calculations

`total = package per-guest price × guests + selected add-on costs (+ service style adjustment where shown)`. The estimate panel recalculates on every input change.

## Quality checks

Verified at all five QA viewports with zero horizontal overflow, broken images, console errors or failed requests. Package selection, add-on repricing, submission, status advancement and persistence were tested.

## Premium Edition (Flask + SQLite)

**Business Concept:** Event catering quotation builder and coordinator pipeline transitioning quotes safely through staged approvals.  
**Technology Stack:** Python 3, Flask 3.1, Flask-SQLAlchemy, Flask-Migrate (Alembic), Flask-WTF (CSRF), SQLite, HTML5, CSS3, Vanilla ES6+ JavaScript, inline SVG.

### Full-Stack Feature Highlights
- Package & add-on pricing calculator, custom guest slider, PII-redacted 5-stage tracker, server-validated stage log audit trail.
- **Security Controls:** `scrypt` password hashes, `HttpOnly`/`SameSite=Lax` sessions, `Flask-WTF` CSRF tokens, rate limiting, strict CSP (`script-src 'self'`), security response headers, `/health/ready` probe, rotating file logs, and transactional DB rollback guards.
- **Preserved Static Build:** Original Volume One static demo remains accessible at [`/demo/index.html`](index.html) when served by Flask.

### Installation & Local Execution

```bash
cd projects/09-catering
python -m pip install -r requirements.txt
cp .env.example .env   # optional overrides
python -m flask --app app db upgrade
python -m flask --app app seed
python app.py          # http://127.0.0.1:5109
```

**Production WSGI (`wsgi.py`):**
```bash
export FLASK_ENV=production
export MINIBUILD_SECRET_KEY="<random-32+-char-secret>"
export SESSION_COOKIE_SECURE=1
gunicorn --bind 127.0.0.1:5109 --workers 1 --threads 4 wsgi:application
```

### Environment Variables (`.env.example`)
| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `FLASK_ENV` | `development` | Selects `DevelopmentConfig`, `TestingConfig`, or `ProductionConfig` (`>=32`-char secret required) |
| `FLASK_DEBUG` | `0` | Keeps debugger disabled unless explicitly enabled locally (`1`) |
| `MINIBUILD_SECRET_KEY` | Dev fallback | Signing key (enforced `>=32` non-placeholder chars in production) |
| `DATABASE_URL` | `sqlite:///instance/09-catering.db` | SQLAlchemy database URI |
| `SESSION_COOKIE_SECURE` | `0` (`1` in prod) | Requires HTTPS cookies and emits HSTS |
| `TRUSTED_HOSTS` | Unset | Optional comma-separated Host allowlist |

### Automated Testing (`12` Tests Passing)
```bash
cd projects/09-catering
python -m pytest -q
```
Includes both functional domain unit suites (`tests/test_app.py`) and enterprise security/integrity checks (`tests/test_security_enterprise.py`).

### Screenshots
| Desktop (`1440×900`) | Mobile (`390×844`) | Workflow Highlight |
| :---: | :---: | :---: |
| ![Desktop](../../docs/screenshots/09-catering/home-1440.png) | ![Mobile](../../docs/screenshots/09-catering/mobile-390.png) | ![Workflow](../../docs/screenshots/09-catering/quote-tracker-1440.png) |

### Known Limitations
- All café branding, prices, transactions, and customer data are fictional demonstration fixtures.
- Default SQLite database and in-process rate limiter assume a single WSGI worker (`--workers 1 --threads 4`); multi-worker deployments should switch `DATABASE_URL` to PostgreSQL and back rate limiting with Redis.
- Payment settlement, invoicing, and e-mail dispatch are simulated locally.
---

## Developer Credit

- **Created & Developed by P. Prasad**
- *"Designed, Built & Developed with passion by P. Prasad."*
