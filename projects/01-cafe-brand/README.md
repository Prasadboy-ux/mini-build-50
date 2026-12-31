# 01 — Aurelia Coffee House · Brand & Storefront

An original editorial brand website for a **fictional** small-batch coffee roaster and bakery in Portland. Built with HTML5, CSS3 and Vanilla JavaScript only; no frameworks, build step or server required.

> **Simulation notice:** Aurelia Coffee House, its address, hours, menu, prices, testimonials and contact form are fictional. The contact form validates locally and displays a simulated confirmation; no message is sent or stored on a server.

## Run locally

Open `index.html` directly in a browser, or from the repository root run any static server and visit `/projects/01-cafe-brand/`.

```bash
python -m http.server 8000
# http://localhost:8000/projects/01-cafe-brand/
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Semantic page structure: hero, story, craft, menu, visit and contact sections |
| `style.css` | Obsidian / ivory / copper palette, editorial typography, responsive layout |
| `script.js` | Parallax hero, IntersectionObserver reveals, animated counters, mobile nav, form validation |
| `README.md` | This guide |

## Features

- Full-bleed parallax hero with layered scrim and editorial typography
- Scroll-reveal chapters and animated craft counters via `IntersectionObserver`
- Seasonal menu and gallery using local photographs from `../../assets/images/`
- Accessible mobile navigation toggle with `aria-expanded`
- Required-field, email and message validation with inline error text and simulated success state
- `prefers-reduced-motion` support (disables parallax, smooth scrolling and reveal motion)

## Design system

- Palette: obsidian `#141210`, ivory `#F2EBE1`, copper `#C98B5B`
- Type: Instrument Serif display with Georgia fallback; system sans body
- Accent imagery: `hero-espresso.jpg`, `espresso-bar.jpg`, `pastry.jpg`, `cafe-interior.jpg`

## Quality checks

Verified at 1440×900, 1024×768, 768×1024, 390×844 and 360×800: zero horizontal overflow, zero broken images, zero console errors and zero failed requests. Contact form validation, success state and mobile menu toggle tested interactively.

## Premium Edition (Flask + SQLite)

**Business Concept:** Editorial café brand showcase and CMS studio for publishing chapters, menu highlights, photography and customer inquiries.  
**Technology Stack:** Python 3, Flask 3.1, Flask-SQLAlchemy, Flask-Migrate (Alembic), Flask-WTF (CSRF), SQLite, HTML5, CSS3, Vanilla ES6+ JavaScript, inline SVG.

### Full-Stack Feature Highlights
- Section/highlight/gallery CRUD, public inquiry intake, staff inquiry triage, allowlisted local imagery, interactive lightbox.
- **Security Controls:** `scrypt` password hashes, `HttpOnly`/`SameSite=Lax` sessions, `Flask-WTF` CSRF tokens, rate limiting, strict CSP (`script-src 'self'`), security response headers, `/health/ready` probe, rotating file logs, and transactional DB rollback guards.
- **Preserved Static Build:** Original Volume One static demo remains accessible at [`/demo/index.html`](index.html) when served by Flask.

### Installation & Local Execution

```bash
cd projects/01-cafe-brand
python -m pip install -r requirements.txt
cp .env.example .env   # optional overrides
python -m flask --app app db upgrade
python -m flask --app app seed
python app.py          # http://127.0.0.1:5101
```

**Production WSGI (`wsgi.py`):**
```bash
export FLASK_ENV=production
export MINIBUILD_SECRET_KEY="<random-32+-char-secret>"
export SESSION_COOKIE_SECURE=1
gunicorn --bind 127.0.0.1:5101 --workers 1 --threads 4 wsgi:application
```

### Environment Variables (`.env.example`)
| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `FLASK_ENV` | `development` | Selects `DevelopmentConfig`, `TestingConfig`, or `ProductionConfig` (`>=32`-char secret required) |
| `FLASK_DEBUG` | `0` | Keeps debugger disabled unless explicitly enabled locally (`1`) |
| `MINIBUILD_SECRET_KEY` | Dev fallback | Signing key (enforced `>=32` non-placeholder chars in production) |
| `DATABASE_URL` | `sqlite:///instance/01-cafe-brand.db` | SQLAlchemy database URI |
| `SESSION_COOKIE_SECURE` | `0` (`1` in prod) | Requires HTTPS cookies and emits HSTS |
| `TRUSTED_HOSTS` | Unset | Optional comma-separated Host allowlist |

### Automated Testing (`17` Tests Passing)
```bash
cd projects/01-cafe-brand
python -m pytest -q
```
Includes both functional domain unit suites (`tests/test_app.py`) and enterprise security/integrity checks (`tests/test_security_enterprise.py`).

### Screenshots
| Desktop (`1440×900`) | Mobile (`390×844`) | Workflow Highlight |
| :---: | :---: | :---: |
| ![Desktop](../../docs/screenshots/01-cafe-brand/home-1440.png) | ![Mobile](../../docs/screenshots/01-cafe-brand/mobile-390.png) | ![Workflow](../../docs/screenshots/01-cafe-brand/lightbox-1440.png) |

### Known Limitations
- All café branding, prices, transactions, and customer data are fictional demonstration fixtures.
- Default SQLite database and in-process rate limiter assume a single WSGI worker (`--workers 1 --threads 4`); multi-worker deployments should switch `DATABASE_URL` to PostgreSQL and back rate limiting with Redis.
- Payment settlement, invoicing, and e-mail dispatch are simulated locally.
---

## Developer Credit

- **Created & Developed by P. Prasad**
- *"Designed, Built & Developed with passion by P. Prasad."*
