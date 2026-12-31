# Implementation Plan — MiniBuild 50 Premium Edition

## Architecture

Each of the ten projects becomes an **independently runnable Flask application** with its own SQLite database, migrations, seed data, templates, static assets and test suite. A reusable core (`backend_core/`) is copied into every project's `app/` package by `tools/setup_core.py`; after copying there are **no cross-project imports**.

```text
projects/<slug>/
├── app.py                  # Flask entry point (port per project: 5101–5110)
├── app/
│   ├── __init__.py         # create_app factory, error handlers, /media, /demo routes
│   ├── config.py           # env-based configuration (DEV/TEST/PROD)
│   ├── extensions.py       # SQLAlchemy, Flask-Migrate, CSRFProtect
│   ├── security.py         # rate limiting, JSON validation, error envelope
│   ├── auth.py             # registration, login, logout, /me, decorators
│   ├── models.py           # User + app-specific domain models
│   ├── routes.py           # public + admin REST endpoints and page route
│   └── seed.py             # `flask seed` demo data command
├── templates/index.html    # Premium Edition UI (Jinja)
├── static/style.css        # Premium Edition styles
├── static/app.js           # API client + UI interactions
├── migrations/             # Flask-Migrate (Alembic)
├── tests/test_app.py       # pytest backend suite
├── requirements.txt
├── .env.example
├── index.html / style.css / script.js   # preserved Volume One static demo
└── README.md
```

## Shared backend foundation

- **Flask 3 / SQLAlchemy 2 / Flask-Migrate / Flask-WTF / Werkzeug**
- Env-driven `SECRET_KEY`, `DATABASE_URL`, `SESSION_COOKIE_SECURE`, `PERMANENT_SESSION_LIFETIME`
- `User` model with `generate_password_hash` (Werkzeug scrypt), roles `admin`, `staff`, `customer`, `is_active`
- Session auth (`SESSION_COOKIE_HTTPONLY`, `SAMESITE=Lax`), logout clearing session, `login_required`, `roles_required`
- CSRF token exchange (`GET /api/csrf`) + `X-CSRFToken` header enforcement via Flask-WTF
- Login rate limiting (in-memory sliding window, 5 attempts / 60 s / IP), generic auth errors
- Central JSON validation and consistent error envelope on `/api/*`
- Parameterized ORM queries only; no raw string SQL
- `flask db init/migrate/upgrade` migrations and `flask seed` idempotent demo data

## Frontend direction

- Every application receives a bespoke visual system (identity, grid, typography, iconography, component treatment) and a real back-office view where the brief requires one.
- Custom inline SVG icon sprite per app; no emoji-as-icon crutches, no framework CSS.
- Distinct empty, loading, error and success states; accessible modals, focus styles, keyboard navigation and `prefers-reduced-motion`.
- The API client sends CSRF headers, handles 401/403/429 gracefully and displays server validation errors inline.
- Auth-gated applications expose sign-in / registration UI wired to `/api/auth/*`; roles gate admin controls in the UI **and** on the server.

## Execution phases

1. **Audit & plan** (`docs/AUDIT.md`, `docs/IMPLEMENTATION_PLAN.md`) — done first.
2. **Backend core + reference app 01** — implement, run pytest, run Playwright viewport/functional QA, fix defects.
3. **Applications 02–10** — implement project by project using the proven core contract, running backend tests and browser QA after each.
4. **Showcase transformation** — metadata for live app URLs, tech badges, feature summaries, screenshots, clearly labelled Live App / Static Demo / Screenshot, GitHub and documentation links, responsive navigation, professional footer.
5. **Documentation & final QA** — `ARCHITECTURE.md`, `SECURITY.md`, updated `PROJECT_CATALOG.md`, `DESIGN_SYSTEM.md`, `TESTING.md`, per-project READMEs, fresh screenshots, full Playwright + pytest run, final release-readiness report.

## Testing contract

- **Backend (pytest):** authentication, registration, password hashing, session expiry config, CSRF rejection, login rate limiting, role authorization, CRUD, validation errors, database persistence, calculation/business logic and API error handling for every application.
- **Frontend (Playwright):** 1440×900, 1024×768, 768×1024, 390×844, 360×800; zero horizontal overflow, broken assets, console errors or failed local requests; keyboard/accessibility spot checks; core user journeys against the live Flask server.
- Results recorded only after execution; failures fixed before proceeding.
---

**Created & Developed by P. Prasad** — *"Designed, Built & Developed with passion by P. Prasad."*
