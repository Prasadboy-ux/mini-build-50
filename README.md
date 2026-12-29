# MiniBuild-50 — Enterprise Hospitality Portfolio (10 / 50 Builds Implemented)

A commercial-grade full-stack portfolio of **10 implemented café business applications** (out of a **50-build roadmap**) paired with a responsive showcase directory. Every application runs standalone using **HTML5, CSS3, Vanilla ES6+ JavaScript, Python 3, Flask, SQLAlchemy, Flask-Migrate (Alembic), Flask-WTF, and SQLite** — with zero frontend frameworks, zero CDN dependencies, and zero paid APIs.

> **Honest Scope & Simulation Disclaimer:** **10 of 50 planned builds implemented** (`01-cafe-brand` through `10-analytics`). All cafés, menus, orders, reservations, loyalty ledgers, stock levels, subscriptions, workshop seats, catering quotes, and analytics datasets are fictional demonstration data. Payments and emails are simulated locally. Each project includes both its upgraded **Premium Edition (Flask + SQLite at `/`)** and its preserved **Volume One Static Demo (at `/demo/index.html`)**.

---

## Portfolio Previews

| Showcase (Obsidian Dark) | Showcase (Mobile 390px) | Showcase (Detail Route) |
| :---: | :---: | :---: |
| ![Showcase Desktop](docs/screenshots/showcase/desktop-1440.png) | ![Showcase Mobile](docs/screenshots/showcase/mobile-390.png) | ![Showcase Detail](docs/screenshots/showcase/detail-01-1440.png) |

---

## Architecture Overview

- **Standalone Applications:** Each project (`projects/01`–`10/`) operates on its own port (`5101`–`5110`), database (`instance/<slug>.db`), Alembic migrations, `wsgi.py` entry point, pytest suites (`test_app.py` + `test_security_enterprise.py`), and custom UI theme. Zero cross-project imports.
- **Shared Security Core (`backend_core/`):** Distributed cleanly via `tools/setup_core.py`, providing `DevelopmentConfig` / `TestingConfig` / `ProductionConfig` (fail-fast `>=32`-char secret enforcement), `scrypt` password hashing, `Flask-WTF` CSRF protection, `HttpOnly`/`SameSite=Lax` sessions, sliding-window rate limiting, `csv_safe()` spreadsheet injection prevention, CSP + security response headers, global DB rollback handlers, `/health/ready` readiness checks, and rotating file logs.
- **Framework-Free Frontend:** Pure HTML5, CSS3 custom properties, Vanilla ES6+ JS, inline SVG icons/charts, `[hidden]` guards, skip links, accessible modals, and `prefers-reduced-motion` support.

---

## The Ten Implemented Applications

| # | Application | Brand | Port | Key Server-Authoritative Workflows | Screenshot |
| :---: | :--- | :--- | :---: | :--- | :---: |
| 01 | [`projects/01-cafe-brand/`](projects/01-cafe-brand/) | **Aurelia Coffee House** | `5101` | Editorial hospitality storefront, gallery lightbox modal, inquiry intake & CMS admin studio | [Preview](docs/screenshots/01-cafe-brand/home-1440.png) |
| 02 | [`projects/02-digital-menu/`](projects/02-digital-menu/) | **Verde Kitchen & Coffee** | `5102` | Searchable catalog, option modifiers, server-computed totals/tax, PII-redacted order tracker & KDS | [Preview](docs/screenshots/02-digital-menu/home-1440.png) |
| 03 | [`projects/03-reservations/`](projects/03-reservations/) | **The Marble Room** | `5103` | Live zoned 8-table floor plan, conflict-safe seat bookings, redacted guest availability & staff board | [Preview](docs/screenshots/03-reservations/home-1440.png) |
| 04 | [`projects/04-loyalty/`](projects/04-loyalty/) | **Kin & Kettle** | `5104` | Member card, 10-stamp tracker, points ledger, tier upgrades & atomic SQL single-use voucher redemption | [Preview](docs/screenshots/04-loyalty/home-1440.png) |
| 05 | [`projects/05-pos/`](projects/05-pos/) | **Counter OS** | `5105` | Keyboard `/` POS register, promo chips (`STAFF20`, `MORNING10`, `LOYAL5`), half-up cent tax, receipts, safe CSV closing | [Preview](docs/screenshots/05-pos/home-1440.png) |
| 06 | [`projects/06-inventory/`](projects/06-inventory/) | **Mill & Stock** | `5106` | Ingredient valuation, par-level alerts, atomic negative-stock guards, purchase receiving & formula-safe CSV ledger | [Preview](docs/screenshots/06-inventory/home-1440.png) |
| 07 | [`projects/07-subscription/`](projects/07-subscription/) | **Solstice Roast Club** | `5107` | Single-origin cadence pricing, ownership-checked member subscriptions, renewal invoicing & admin catalog | [Preview](docs/screenshots/07-subscription/home-1440.png) |
| 08 | [`projects/08-events/`](projects/08-events/) | **Atelier Pour** | `5108` | Coffee workshop calendar, search filter, `BEGIN IMMEDIATE` capacity locks, email-verified cancel & roster desk | [Preview](docs/screenshots/08-events/home-1440.png) |
| 09 | [`projects/09-catering/`](projects/09-catering/) | **Grand Table Catering** | `5109` | Package/guest range builder, itemized quotes, PII-redacted 5-stage tracker & staff stage transitions | [Preview](docs/screenshots/09-catering/home-1440.png) |
| 10 | [`projects/10-analytics/`](projects/10-analytics/) | **Sable & Ember Analytics** | `5110` | SQL date-range KPIs, keyboard-accessible SVG trend & hourly charts, inventory health & formula-safe CSV export | [Preview](docs/screenshots/10-analytics/home-1440.png) |

---

## Quick Start

### 1. Run the Root Showcase
```bash
python -m http.server 8000
# Visit http://127.0.0.1:8000/
```

### 2. Run Any Flask Application (`01`–`10`)
```bash
cd projects/01-cafe-brand
python -m pip install -r requirements.txt
python -m flask --app app db upgrade
python -m flask --app app seed
python app.py
# Visit http://127.0.0.1:5101/ (or /demo/index.html for Volume One static build)
```

**Seeded Local Demo Accounts:**
| Role | Email | Password |
| :--- | :--- | :--- |
| `admin` | `admin@minibuild.local` | `AdminPass123!` |
| `staff` | `staff@minibuild.local` | `StaffPass123!` |
| `customer` | `customer@minibuild.local` | `CustomerPass123!` |

*(Demo credentials are for local evaluation only — rotate or clear seeded users before shared deployment.)*

---

## Environment, Security & Deployment

- **Configuration Template:** Copy `projects/<slug>/.env.example` to `.env` for local overrides (`FLASK_ENV`, `FLASK_DEBUG=0`, `MINIBUILD_SECRET_KEY`, `DATABASE_URL`, `SESSION_COOKIE_SECURE`, `TRUSTED_HOSTS`). Production mode requires `MINIBUILD_SECRET_KEY` of at least 32 non-placeholder characters and `DEBUG=False`.
- **WSGI & Hosting:** Each project provides `wsgi.py` (`application`) for `gunicorn` or `waitress`. See [`docs/DEPLOYMENT_GUIDE.md`](docs/DEPLOYMENT_GUIDE.md) and [`docs/BACKUP_RECOVERY.md`](docs/BACKUP_RECOVERY.md).
- **Security Controls:** See [`docs/SECURITY_AUDIT.md`](docs/SECURITY_AUDIT.md), [`docs/SECURITY_REMEDIATION.md`](docs/SECURITY_REMEDIATION.md), and [`docs/SECURITY_TEST_REPORT.md`](docs/SECURITY_TEST_REPORT.md).

---

## Automated Verification Summary

- **Backend & Security Suite (`pytest`):** `196 passed, 0 failed` (`118` baseline + `78` enterprise security/integrity tests) across all ten applications (`01`–`10`).
- **Browser QA (Playwright Chromium):** Verified across all 6 viewports (`1920x1080`, `1440x900`, `1280x800`, `768x1024`, `390x844`, `360x800`) on Showcase, `404.html`, all 10 live Flask apps, and all 10 `/demo/index.html` routes with `0` horizontal overflows, `0` broken images, and `0` JS/CSP console errors.

---

## Engineering Audit & Portfolio Documentation (`docs/`)

| Document | Coverage |
| :--- | :--- |
| [`docs/MASTER_ENGINEERING_AUDIT.md`](docs/MASTER_ENGINEERING_AUDIT.md) | Consolidated executive engineering audit scorecard |
| [`docs/SECURITY_AUDIT.md`](docs/SECURITY_AUDIT.md) | Vulnerability findings, severity classification & RBAC matrix |
| [`docs/SECURITY_REMEDIATION.md`](docs/SECURITY_REMEDIATION.md) | Exact security fixes applied & verification links |
| [`docs/SECURITY_TEST_REPORT.md`](docs/SECURITY_TEST_REPORT.md) | Per-project security & automated test breakdown |
| [`docs/BACKEND_ARCHITECTURE_AUDIT.md`](docs/BACKEND_ARCHITECTURE_AUDIT.md) | Config, WSGI, error rollbacks, health probes & logging |
| [`docs/DATABASE_INTEGRITY_REPORT.md`](docs/DATABASE_INTEGRITY_REPORT.md) | Schemas, atomic SQL locks, cent arithmetic & index migrations |
| [`docs/API_DOCUMENTATION.md`](docs/API_DOCUMENTATION.md) | CSRF, error envelopes, shared & app-specific API endpoints |
| [`docs/FRONTEND_AUDIT.md`](docs/FRONTEND_AUDIT.md) | Architecture restrictions, CSP compliance & responsive UI states |
| [`docs/ACCESSIBILITY_REPORT.md`](docs/ACCESSIBILITY_REPORT.md) | WCAG 2.2 AA DOM checks, keyboard navigation & motion support |
| [`docs/PERFORMANCE_REPORT.md`](docs/PERFORMANCE_REPORT.md) | Measured Chromium FCP, load timing, payload & cache strategy |
| [`docs/PRODUCTION_READINESS.md`](docs/PRODUCTION_READINESS.md) | Configuration verification & multi-worker deployment caveats |
| [`docs/DEPLOYMENT_GUIDE.md`](docs/DEPLOYMENT_GUIDE.md) | Development, WSGI (`gunicorn`/`waitress`) & reverse proxy steps |
| [`docs/BACKUP_RECOVERY.md`](docs/BACKUP_RECOVERY.md) | Online SQLite/PostgreSQL backup, restore & rollback procedures |
| [`docs/GITHUB_READINESS.md`](docs/GITHUB_READINESS.md) | Repository hygiene, `.gitignore`, screenshots & release checks |

---

## Roadmap

- **Implemented:** Projects `01`–`10` (Hospitality, Brand CMS, Ordering, Reservations, Loyalty, POS, Inventory, Subscriptions, Workshops, Catering Quotes & Analytics).
- **Planned (`11`–`50`):** Future builds remain unimplemented and are never represented as complete until built and tested.

## License

MIT — see [`LICENSE`](LICENSE).
