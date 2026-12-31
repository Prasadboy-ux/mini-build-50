# 08 — Atelier Pour · Events & Workshops

A workshop booking calendar for a **fictional** coffee education studio. Guests filter sessions, inspect details and reserve multiple seats with capacity-aware validation and cancellation.

> **Simulation notice:** Workshops, dates, instructors, seat counts, prices and booking codes are fictional. Registration is simulated locally and stored in `localStorage`.

## Run locally

```bash
python -m http.server 8000
# http://localhost:8000/projects/08-events/
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Hero, schedule filters, event grid, ticket list, event registration modal, confirmation |
| `style.css` | Ochre / linen / burgundy palette, editorial cards and modal styling |
| `script.js` | Seven workshops, filters, seat capacity rules, form validation, ticket cancellation, persistence |
| `README.md` | This guide |

## Features

- Seven workshops across Brewing, Barista, Tasting and Bakery categories
- Category filter chips and live remaining-seat indicators
- Event modal with specs, inclusions and seat count selector
- Live total price (`seat price × seats`) and validation for name, email and remaining capacity
- Confirmation code and booking management list
- Cancelling a ticket restores the exact number of seats to the event
- Reset demo seats control; state persisted under `mb50-atelier-events`

## Business rules

A registration is accepted only when the requested seat count is at most the event's current remaining seats. Cancellation returns seats up to the original capacity so inventory can never exceed the room size.

## Quality checks

Verified at all five QA viewports with zero horizontal overflow, broken images, console errors or failed requests. Event filtering, seat pricing, registration, confirmation, cancellation and persistence were tested.

## Premium Edition (Flask + SQLite)

**Business Concept:** Coffee education workshop calendar and ticketing portal with concurrency-safe capacity locking and attendance rosters.  
**Technology Stack:** Python 3, Flask 3.1, Flask-SQLAlchemy, Flask-Migrate (Alembic), Flask-WTF (CSRF), SQLite, HTML5, CSS3, Vanilla ES6+ JavaScript, inline SVG.

### Full-Stack Feature Highlights
- Category/search filtering, SQLite `BEGIN IMMEDIATE` capacity locks, email-verified ticket lookup & cancellation, admin roster.
- **Security Controls:** `scrypt` password hashes, `HttpOnly`/`SameSite=Lax` sessions, `Flask-WTF` CSRF tokens, rate limiting, strict CSP (`script-src 'self'`), security response headers, `/health/ready` probe, rotating file logs, and transactional DB rollback guards.
- **Preserved Static Build:** Original Volume One static demo remains accessible at [`/demo/index.html`](index.html) when served by Flask.

### Installation & Local Execution

```bash
cd projects/08-events
python -m pip install -r requirements.txt
cp .env.example .env   # optional overrides
python -m flask --app app db upgrade
python -m flask --app app seed
python app.py          # http://127.0.0.1:5108
```

**Production WSGI (`wsgi.py`):**
```bash
export FLASK_ENV=production
export MINIBUILD_SECRET_KEY="<random-32+-char-secret>"
export SESSION_COOKIE_SECURE=1
gunicorn --bind 127.0.0.1:5108 --workers 1 --threads 4 wsgi:application
```

### Environment Variables (`.env.example`)
| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `FLASK_ENV` | `development` | Selects `DevelopmentConfig`, `TestingConfig`, or `ProductionConfig` (`>=32`-char secret required) |
| `FLASK_DEBUG` | `0` | Keeps debugger disabled unless explicitly enabled locally (`1`) |
| `MINIBUILD_SECRET_KEY` | Dev fallback | Signing key (enforced `>=32` non-placeholder chars in production) |
| `DATABASE_URL` | `sqlite:///instance/08-events.db` | SQLAlchemy database URI |
| `SESSION_COOKIE_SECURE` | `0` (`1` in prod) | Requires HTTPS cookies and emits HSTS |
| `TRUSTED_HOSTS` | Unset | Optional comma-separated Host allowlist |

### Automated Testing (`12` Tests Passing)
```bash
cd projects/08-events
python -m pytest -q
```
Includes both functional domain unit suites (`tests/test_app.py`) and enterprise security/integrity checks (`tests/test_security_enterprise.py`).

### Screenshots
| Desktop (`1440×900`) | Mobile (`390×844`) | Workflow Highlight |
| :---: | :---: | :---: |
| ![Desktop](../../docs/screenshots/08-events/home-1440.png) | ![Mobile](../../docs/screenshots/08-events/mobile-390.png) | ![Workflow](../../docs/screenshots/08-events/workshops-filter-1440.png) |

### Known Limitations
- All café branding, prices, transactions, and customer data are fictional demonstration fixtures.
- Default SQLite database and in-process rate limiter assume a single WSGI worker (`--workers 1 --threads 4`); multi-worker deployments should switch `DATABASE_URL` to PostgreSQL and back rate limiting with Redis.
- Payment settlement, invoicing, and e-mail dispatch are simulated locally.
---

## Developer Credit

- **Created & Developed by P. Prasad**
- *"Designed, Built & Developed with passion by P. Prasad."*
