# 04 — Kin & Kettle · Café Loyalty Program

A tactile digital loyalty card for a **fictional** neighbourhood café. Members simulate purchases to earn points and coffee stamps, climb tiers, redeem rewards and track all activity.

> **Simulation notice:** Kin & Kettle, its membership IDs, points, stamps, rewards and voucher codes are fictional. Nothing is connected to a real loyalty platform; everything is stored in `localStorage`.

## Run locally

```bash
python -m http.server 8000
# http://localhost:8000/projects/04-loyalty/
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Hero, digital card, points/stamps panels, rewards catalogue, tiers, activity table, voucher overlay |
| `style.css` | Terracotta / oat / amber palette, layered card styling, responsive grid |
| `script.js` | State model, purchase simulation, tier progression, redemption, voucher codes, persistence |
| `README.md` | This guide |

## Features

- Three membership tiers: Seed (0), Regular (300), Reserve (800 points)
- Simulated purchases awarding points and coffee stamps
- Eight-stamp card that redeems a free house coffee voucher
- Eight rewards with point-based affordability and instant voucher generation
- Live activity ledger with positive and negative point entries
- Pointer-reactive card tilt on fine-pointer devices (disabled for reduced motion)
- Reset demo control and `localStorage` persistence under `mb50-kin-loyalty`

## Quality checks

Verified at all five QA viewports with zero horizontal overflow, broken images, console errors or failed requests. Point earning, stamp completion, exact-point reward deduction, voucher issue and reload persistence were tested.

## Premium Edition (Flask + SQLite)

**Business Concept:** Member loyalty card, 10-stamp tracker, multi-tier rewards catalog and single-use voucher redemption desk.  
**Technology Stack:** Python 3, Flask 3.1, Flask-SQLAlchemy, Flask-Migrate (Alembic), Flask-WTF (CSRF), SQLite, HTML5, CSS3, Vanilla ES6+ JavaScript, inline SVG.

### Full-Stack Feature Highlights
- Automatic member code creation, server points & stamps ledger, atomic voucher redemption (`db.update`), staff earn/redeem desk.
- **Security Controls:** `scrypt` password hashes, `HttpOnly`/`SameSite=Lax` sessions, `Flask-WTF` CSRF tokens, rate limiting, strict CSP (`script-src 'self'`), security response headers, `/health/ready` probe, rotating file logs, and transactional DB rollback guards.
- **Preserved Static Build:** Original Volume One static demo remains accessible at [`/demo/index.html`](index.html) when served by Flask.

### Installation & Local Execution

```bash
cd projects/04-loyalty
python -m pip install -r requirements.txt
cp .env.example .env   # optional overrides
python -m flask --app app db upgrade
python -m flask --app app seed
python app.py          # http://127.0.0.1:5104
```

**Production WSGI (`wsgi.py`):**
```bash
export FLASK_ENV=production
export MINIBUILD_SECRET_KEY="<random-32+-char-secret>"
export SESSION_COOKIE_SECURE=1
gunicorn --bind 127.0.0.1:5104 --workers 1 --threads 4 wsgi:application
```

### Environment Variables (`.env.example`)
| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `FLASK_ENV` | `development` | Selects `DevelopmentConfig`, `TestingConfig`, or `ProductionConfig` (`>=32`-char secret required) |
| `FLASK_DEBUG` | `0` | Keeps debugger disabled unless explicitly enabled locally (`1`) |
| `MINIBUILD_SECRET_KEY` | Dev fallback | Signing key (enforced `>=32` non-placeholder chars in production) |
| `DATABASE_URL` | `sqlite:///instance/04-loyalty.db` | SQLAlchemy database URI |
| `SESSION_COOKIE_SECURE` | `0` (`1` in prod) | Requires HTTPS cookies and emits HSTS |
| `TRUSTED_HOSTS` | Unset | Optional comma-separated Host allowlist |

### Automated Testing (`27` Tests Passing)
```bash
cd projects/04-loyalty
python -m pytest -q
```
Includes both functional domain unit suites (`tests/test_app.py`) and enterprise security/integrity checks (`tests/test_security_enterprise.py`).

### Screenshots
| Desktop (`1440×900`) | Mobile (`390×844`) | Workflow Highlight |
| :---: | :---: | :---: |
| ![Desktop](../../docs/screenshots/04-loyalty/home-1440.png) | ![Mobile](../../docs/screenshots/04-loyalty/mobile-390.png) | ![Workflow](../../docs/screenshots/04-loyalty/member-signed-in-1440.png) |

### Known Limitations
- All café branding, prices, transactions, and customer data are fictional demonstration fixtures.
- Default SQLite database and in-process rate limiter assume a single WSGI worker (`--workers 1 --threads 4`); multi-worker deployments should switch `DATABASE_URL` to PostgreSQL and back rate limiting with Redis.
- Payment settlement, invoicing, and e-mail dispatch are simulated locally.
---

## Developer Credit

- **Created & Developed by P. Prasad**
- *"Designed, Built & Developed with passion by P. Prasad."*
