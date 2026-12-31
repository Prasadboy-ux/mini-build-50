# 03 — The Marble Room · Table Reservations

A refined table-booking desk for a **fictional** café dining room. Guests choose a date, time, party size and table on an interactive floor plan, then receive a confirmation ticket they can cancel.

> **Simulation notice:** The Marble Room, its opening hours, tables, availability and reservation codes are fictional. No booking is sent to a restaurant; reservations are stored locally in `localStorage`.

## Run locally

```bash
python -m http.server 8000
# http://localhost:8000/projects/03-reservations/
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Hero, booking desk, live selection summary, management list, confirmation overlay |
| `style.css` | Navy / champagne palette, floor-plan grid, responsive two-column booking layout |
| `script.js` | Date chips, time slots, capacity and conflict rules, validation, tickets, persistence |
| `README.md` | This guide |

## Features

- Seven-day date chip bar plus native date picker (today forward)
- Time-slot selection with per-table booking conflict checks
- Interactive 8-table floor plan spanning Window, Lounge and Counter zones
- Tables disabled automatically when too small for the party or already booked at that date/time
- Guest name, email and phone validation with inline errors
- Confirmation ticket with generated code and cancellation flow
- Reservation list persisted under `mb50-marble-bookings`

## Business rules

A table is selectable only if `table.seats >= party`, no confirmed booking uses that table on the chosen date and time, and the date is today or later. Cancelling a booking frees the table for that slot again.

## Quality checks

Verified at all five QA viewports with zero horizontal overflow, broken images, console errors or failed requests. Validation, slot/table selection, confirmation, cancellation and reload persistence were tested.

## Premium Edition (Flask + SQLite)

**Business Concept:** Dining room table reservation platform featuring conflict-free scheduling across seating zones and staff table management.  
**Technology Stack:** Python 3, Flask 3.1, Flask-SQLAlchemy, Flask-Migrate (Alembic), Flask-WTF (CSRF), SQLite, HTML5, CSS3, Vanilla ES6+ JavaScript, inline SVG.

### Full-Stack Feature Highlights
- Quick date chips, party/zone availability API, redacted public guest display, double-booking conflict prevention, staff check-in desk.
- **Security Controls:** `scrypt` password hashes, `HttpOnly`/`SameSite=Lax` sessions, `Flask-WTF` CSRF tokens, rate limiting, strict CSP (`script-src 'self'`), security response headers, `/health/ready` probe, rotating file logs, and transactional DB rollback guards.
- **Preserved Static Build:** Original Volume One static demo remains accessible at [`/demo/index.html`](index.html) when served by Flask.

### Installation & Local Execution

```bash
cd projects/03-reservations
python -m pip install -r requirements.txt
cp .env.example .env   # optional overrides
python -m flask --app app db upgrade
python -m flask --app app seed
python app.py          # http://127.0.0.1:5103
```

**Production WSGI (`wsgi.py`):**
```bash
export FLASK_ENV=production
export MINIBUILD_SECRET_KEY="<random-32+-char-secret>"
export SESSION_COOKIE_SECURE=1
gunicorn --bind 127.0.0.1:5103 --workers 1 --threads 4 wsgi:application
```

### Environment Variables (`.env.example`)
| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `FLASK_ENV` | `development` | Selects `DevelopmentConfig`, `TestingConfig`, or `ProductionConfig` (`>=32`-char secret required) |
| `FLASK_DEBUG` | `0` | Keeps debugger disabled unless explicitly enabled locally (`1`) |
| `MINIBUILD_SECRET_KEY` | Dev fallback | Signing key (enforced `>=32` non-placeholder chars in production) |
| `DATABASE_URL` | `sqlite:///instance/03-reservations.db` | SQLAlchemy database URI |
| `SESSION_COOKIE_SECURE` | `0` (`1` in prod) | Requires HTTPS cookies and emits HSTS |
| `TRUSTED_HOSTS` | Unset | Optional comma-separated Host allowlist |

### Automated Testing (`26` Tests Passing)
```bash
cd projects/03-reservations
python -m pytest -q
```
Includes both functional domain unit suites (`tests/test_app.py`) and enterprise security/integrity checks (`tests/test_security_enterprise.py`).

### Screenshots
| Desktop (`1440×900`) | Mobile (`390×844`) | Workflow Highlight |
| :---: | :---: | :---: |
| ![Desktop](../../docs/screenshots/03-reservations/home-1440.png) | ![Mobile](../../docs/screenshots/03-reservations/mobile-390.png) | ![Workflow](../../docs/screenshots/03-reservations/floor-plan-1440.png) |

### Known Limitations
- All café branding, prices, transactions, and customer data are fictional demonstration fixtures.
- Default SQLite database and in-process rate limiter assume a single WSGI worker (`--workers 1 --threads 4`); multi-worker deployments should switch `DATABASE_URL` to PostgreSQL and back rate limiting with Redis.
- Payment settlement, invoicing, and e-mail dispatch are simulated locally.
---

## Developer Credit

- **Created & Developed by P. Prasad**
- *"Designed, Built & Developed with passion by P. Prasad."*
