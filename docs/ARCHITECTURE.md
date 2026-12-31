# Architecture — MiniBuild 50 Premium Edition

## Design principles

1. **Independent applications.** Each of the ten projects runs from its own `app.py`, binds its own port (5101–5110), stores data in its own `instance/<slug>.db`, and owns its templates, static assets, migrations and pytest suite. No project imports another project.
2. **Reusable core without runtime coupling.** `backend_core/` holds the shared Flask foundation. `tools/setup_core.py` copies those files into each project's `app/` package once. After copying, each project is self-contained; editing the template core does not affect existing projects until explicitly re-copied.
3. **Authoritative server logic.** Prices, taxes, discounts, capacity, stock quantities, loyalty balances, quote totals and analytics aggregations are computed and persisted by Flask/SQLAlchemy, not trusted from browser input.
4. **Preservation.** Volume One `index.html`, `style.css`, `script.js`, photography and screenshots remain untouched. Each Flask app serves the original static edition at `/demo/index.html`; the Premium Edition is served at `/`.

## Project layout

```text
projects/<slug>/
├── app.py                     Flask entry point (127.0.0.1:5101–5110)
├── app/
│   ├── __init__.py            create_app factory, error handlers, /media and /demo
│   ├── config.py              env-driven Config / TestConfig
│   ├── settings.py            APP_SLUG, APP_NAME, APP_PORT
│   ├── extensions.py          db, migrate, csrf extension instances
│   ├── core_models.py         User model + utcnow helper
│   ├── domain_models.py       application-specific SQLAlchemy models
│   ├── models.py              re-exports User and all domain models for Alembic
│   ├── security.py            validation, API error envelope, rate limiter
│   ├── auth.py                session auth, roles, /api/auth/* endpoints
│   ├── domain_seed.py         idempotent `flask seed` domain data
│   ├── seed.py                ensures demo users, invokes seed_domain()
│   └── routes.py              public and admin REST endpoints
├── templates/index.html       Premium Edition UI
├── static/style.css           bespoke design system
├── static/app.js              API client and interactions
├── migrations/                Flask-Migrate / Alembic versions
├── tests/test_app.py          pytest backend suite
├── instance/<slug>.db         local SQLite database (gitignored)
├── .env.example               configuration template
├── requirements.txt
├── index.html / style.css / script.js   preserved Volume One static demo
└── README.md
```

## Request and data flow

```text
Browser (HTML5 / CSS3 / Vanilla JS ES6+ / SVG)
   │  GET /api/csrf  →  X-CSRFToken on all state-changing requests
   │  JSON REST over same-origin session cookies
   ▼
Flask app factory
   ├── Blueprint /api/auth   (register, login, logout, me, session)
   ├── Blueprint /api        (public + role-gated domain endpoints)
   ├── /media/<allowlist>    (16 local photographs only)
   ├── /demo/<allowlist>     (preserved Volume One HTML/CSS/JS)
   └── error handlers        (consistent JSON envelope on /api/*)
   ▼
SQLAlchemy ORM → SQLite → Alembic migrations
```

## Authentication & authorization model

- `User` has `name`, unique `email`, scrypt `password_hash`, `role` (`admin`, `staff`, `customer`), `is_active`, `created_at`.
- Session keys `_user_id`, `_role`, `_login_at`; cookie `HttpOnly`, `SameSite=Lax`, optional `Secure`, 8-hour permanent session lifetime with server-side `_login_at` check.
- `login_required` returns 401; `roles_required(*roles)` returns 403. Admin endpoints check roles on the server; UI role gating is convenience only.
- Self-registration always creates `customer` role. Demo `flask seed` creates `admin`, `staff` and `customer` accounts.

## Domain model coverage

| # | Application | Core persisted entities |
| --- | --- | --- |
| 01 | Aurelia Coffee House | `PageSection`, `MenuHighlight`, `GalleryItem`, `Inquiry` |
| 02 | Verde Kitchen & Coffee | `Category`, `Product`, `ModifierGroup`, `ModifierOption`, `Order`, `OrderItem`, `OrderItemModifier` |
| 03 | The Marble Room | `DiningTable`, `Customer`, `Reservation` |
| 04 | Kin & Kettle | `LoyaltyAccount`, `PointsEntry`, `Reward`, `Voucher` |
| 05 | Counter OS | products, sales transactions, line items, discounts/taxes, receipts, closing reports |
| 06 | Mill & Stock | ingredients, stock movements, suppliers, purchases, alerts, valuation |
| 07 | Solstice Roast Club | products, plans, subscriptions, invoices/billing events, renewals, order history |
| 08 | Atelier Pour | events, registrations, participants, capacity, cancellations, attendance |
| 09 | Grand Table Catering | packages, quotes, quote line items, customers, stages |
| 10 | Sable & Ember | seeded sales/orders/inventory facts for SQL-driven analytics and CSV exports |

## Database migrations & seeding

```bat
cd projects\01-cafe-brand
py -3 -m flask --app app db upgrade
py -3 -m flask --app app seed
py -3 app.py
```

Configuration precedence: environment variables (`MINIBUILD_SECRET_KEY`, `DATABASE_URL`, `SESSION_COOKIE_SECURE`, `PORT`) over per-app development defaults. `TestConfig` uses an in-memory SQLite URI and disables CSRF only for backend unit tests; security tests explicitly re-enable CSRF.

## Frontend architecture

- No frameworks, bundlers, CSS utility kits or CDN scripts. Local font stacks, locally stored photography and inline SVG icons/charts.
- Every app has a distinct palette, typographic hierarchy, grid, iconography and back-office treatment.
- API client handles CSRF handshake, 401/403/429 responses, field-level validation messages, and explicit loading, empty, error and success states.
- Mobile-first CSS with `prefers-reduced-motion`, visible focus rings, skip links, labelled controls and `aria-live` status regions.

## Showcase & Volume 6 architecture

Root `index.html`, `404.html`, `css/` and `js/` form a standalone static portfolio dashboard:
- `js/site-config.js` centralizes P. Prasad's branding, GitHub link (`https://github.com/Prasadboy-ux`), and customizable contact placeholders (`[INSERT YOUR EMAIL]`, `[INSERT YOUR LINKEDIN PROFILE URL]`, `[INSERT YOUR PORTFOLIO URL]`).
- `js/motion.js` implements GPU-composited Web Animations API stagger reveals, numeric counters, and subtle depth interactions gated on `prefers-reduced-motion`.
- `js/projects-data.js` defines `VOLUMES` 1–6 across **60 entries**: 10 completed Volume 1 Flask apps (`01`–`10`), 40 clearly labeled **Planned** builds (`11`–`50`) across Volumes 2–5, and 10 completed Volume 6 games (`51`–`60` under `projects/51`–`60/`, backed by shared studio & WebGL2 modules under `projects/shared/vol6-{types.d.ts,studio.css,studio.js,webgl.js}`). True real-time WebGL2 (`GLSL ES 3.00`) powers `54`, `58`, and `60`, while layered 2.5D Canvas/SVG and CSS 3D transform `51`, `52`, `53`, `55`, `56`, `57`, and `59`.
- `js/main.js` renders live Volume telemetry, multi-axis filtering (volume, status, category, search, sort, grid/list), catalog CSV export (`csvSafe`), print support, interactive contact/copy-email actions, detail views, and custom 404 views.

**Created & Developed by P. Prasad.** — *"Designed, Built & Developed with passion by P. Prasad."*

## Deployment scope (honest status)

These applications are verified locally with the Flask development server and an in-process login rate limiter. They are **not** presented as production-deployed or externally integrated: HTTPS termination, a shared persistent rate-limit store, secret management, structured audit logging, backup/restore and WSGI/ASGI process supervision remain deployment tasks outside this local edition.
