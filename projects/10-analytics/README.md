# 10 — Sable & Ember · Café Analytics Dashboard

A business intelligence dashboard for a **fictional** café group. Built entirely with HTML, CSS, Vanilla JS and hand-drawn SVG charts — no charting library and no backend.

> **Simulation notice:** The 90 days of daily revenue, orders, category mix, best sellers and hourly traffic are deterministic sample data generated in the browser. There is no live data connection.

## Run locally

```bash
python -m http.server 8000
# http://localhost:8000/projects/10-analytics/
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | KPI grid, trend chart, category mix, top sellers, hourly bars, daily ledger, CSV export |
| `style.css` | Obsidian / ice / mint / coral analytical palette, dashboard grid, responsive tables |
| `script.js` | Deterministic 90-day dataset, range switching, animated counters, SVG charts, tooltips, CSV |
| `README.md` | This guide |

## Features

- 7 / 30 / 90-day range switching that recomputes every widget
- Animated KPI counters for revenue, orders, average order value and growth
- Interactive SVG revenue and order trend chart with hover tooltip and crosshair
- Category performance bars, best-selling product table and hourly traffic chart
- Daily breakdown table with comparison against the period's daily mean
- Range-aware CSV download (`sable-ember-analytics-<range>d.csv`)
- `prefers-reduced-motion` disables counter and chart animations

## Data model

A seeded pseudo-random generator creates 90 daily records with weekend lift, gradual upward trend and bounded noise. All figures are reproducible on every page load and never call an external API.

## Quality checks

Verified at all five QA viewports with zero horizontal overflow, broken images, console errors or failed requests. Range switching, all chart/table renders and CSV export were tested.

## Premium Edition (Flask + SQLite)

**Business Concept:** Executive SQLite analytics dashboard with date-range comparisons, interactive inline SVG visualizations and CSV export.  
**Technology Stack:** Python 3, Flask 3.1, Flask-SQLAlchemy, Flask-Migrate (Alembic), Flask-WTF (CSRF), SQLite, HTML5, CSS3, Vanilla ES6+ JavaScript, inline SVG.

### Full-Stack Feature Highlights
- 7/30/90-day SQL aggregations, period comparisons, keyboard/focus-accessible SVG trend & hourly charts, formula-safe CSV export.
- **Security Controls:** `scrypt` password hashes, `HttpOnly`/`SameSite=Lax` sessions, `Flask-WTF` CSRF tokens, rate limiting, strict CSP (`script-src 'self'`), security response headers, `/health/ready` probe, rotating file logs, and transactional DB rollback guards.
- **Preserved Static Build:** Original Volume One static demo remains accessible at [`/demo/index.html`](index.html) when served by Flask.

### Installation & Local Execution

```bash
cd projects/10-analytics
python -m pip install -r requirements.txt
cp .env.example .env   # optional overrides
python -m flask --app app db upgrade
python -m flask --app app seed
python app.py          # http://127.0.0.1:5110
```

**Production WSGI (`wsgi.py`):**
```bash
export FLASK_ENV=production
export MINIBUILD_SECRET_KEY="<random-32+-char-secret>"
export SESSION_COOKIE_SECURE=1
gunicorn --bind 127.0.0.1:5110 --workers 1 --threads 4 wsgi:application
```

### Environment Variables (`.env.example`)
| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `FLASK_ENV` | `development` | Selects `DevelopmentConfig`, `TestingConfig`, or `ProductionConfig` (`>=32`-char secret required) |
| `FLASK_DEBUG` | `0` | Keeps debugger disabled unless explicitly enabled locally (`1`) |
| `MINIBUILD_SECRET_KEY` | Dev fallback | Signing key (enforced `>=32` non-placeholder chars in production) |
| `DATABASE_URL` | `sqlite:///instance/10-analytics.db` | SQLAlchemy database URI |
| `SESSION_COOKIE_SECURE` | `0` (`1` in prod) | Requires HTTPS cookies and emits HSTS |
| `TRUSTED_HOSTS` | Unset | Optional comma-separated Host allowlist |

### Automated Testing (`12` Tests Passing)
```bash
cd projects/10-analytics
python -m pytest -q
```
Includes both functional domain unit suites (`tests/test_app.py`) and enterprise security/integrity checks (`tests/test_security_enterprise.py`).

### Screenshots
| Desktop (`1440×900`) | Mobile (`390×844`) | Workflow Highlight |
| :---: | :---: | :---: |
| ![Desktop](../../docs/screenshots/10-analytics/home-1440.png) | ![Mobile](../../docs/screenshots/10-analytics/mobile-390.png) | ![Workflow](../../docs/screenshots/10-analytics/interactive-charts-1440.png) |

### Known Limitations
- All café branding, prices, transactions, and customer data are fictional demonstration fixtures.
- Default SQLite database and in-process rate limiter assume a single WSGI worker (`--workers 1 --threads 4`); multi-worker deployments should switch `DATABASE_URL` to PostgreSQL and back rate limiting with Redis.
- Payment settlement, invoicing, and e-mail dispatch are simulated locally.
---

## Developer Credit

- **Created & Developed by P. Prasad**
- *"Designed, Built & Developed with passion by P. Prasad."*
