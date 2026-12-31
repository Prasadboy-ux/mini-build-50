# Backend Architecture Audit — MiniBuild 50

## Architectural Overview

Each of the ten applications (`01`–`10`) runs as an isolated Flask 3.1 application factory (`create_app()` in `app/__init__.py`) backed by SQLAlchemy 2.0, Flask-Migrate (Alembic), Flask-WTF (`CSRFProtect`), and SQLite (`DATABASE_URL`-configurable). Shared infrastructure originates from `backend_core/` and is distributed via `tools/setup_core.py`, ensuring zero cross-project runtime coupling while enforcing identical configuration, security headers, authentication, error envelopes, and observability standards.

---

## Audit Findings & Improvements Implemented

| Area | Baseline Observation | Architectural Upgrade Implemented |
| :--- | :--- | :--- |
| **Environment Lifecycle Config** | `Config` & `TestConfig` only; no `ProductionConfig`; `app.run(..., debug=True)` hardcoded in all 10 `app.py` files; missing `wsgi.py` WSGI entry points. | Added `DevelopmentConfig`, `TestingConfig`, `ProductionConfig`, `get_config_class()`, `validate_production_config()`, `MAX_CONTENT_LENGTH = 1 MiB`, `TRUSTED_HOSTS` support, `FLASK_DEBUG` env-controlled `app.py`, and dedicated `wsgi.py` (`application`) in every project `01`–`10`. |
| **Error Handling & Transactions** | Only `ValidationError` and `HTTPException` had handlers; unhandled `IntegrityError` or `SQLAlchemyError` could leak uncaught 500s or leave dirty transactions without rollback. | Added global `IntegrityError` (`409 conflict` + rollback), `SQLAlchemyError` (`500 database_error` + rollback), and fallback `Exception` (`500 internal_error` + rollback) handlers in `backend_core/__init__.py` supporting both `/api/*` JSON envelopes and branded HTML error templates. |
| **Logging & Telemetry** | Default Flask logger only; no persistent rotating logs or structured auth/RBAC audit trail. | Added `_configure_logging()` (`RotatingFileHandler` -> `instance/logs/<slug>.log`, 1 MB × 5 backups for non-test environments) and secret-redacted `log_security_event()` telemetry tracking login success/failure, registration conflicts, RBAC 401/403 denials, rate-limit trips, logout, and DB errors without logging credentials or raw emails (`mask_email()`). |
| **Health & Readiness Checks** | `/health` returned static `{"status": "ok", "app": slug}` without checking DB connectivity. | Preserved `/health` exact JSON schema for backward compatibility across existing checks and Showcase monitoring; added `/health/ready` executing `SELECT 1` against SQLAlchemy and returning HTTP `503` on database failure. |
| **Server-Side Calculation Authority** | Server-side calculations already solid (`02` menu pricing/tax, `04` tiers/points, `05` integer-cent tax/discount, `07` cadence billing, `09` quote totals, `10` SQL reporting). | Added rollback protection on multi-step commits (`05-pos`, `08-events`, `10-analytics`) and SQL-atomic conditional updates on state transitions (`04-loyalty` voucher redemption, `06-inventory` stock decrement). |
| **Static Asset & Demo Routing** | Preserved `/demo/index.html` links `../../assets/images/...` resolved to `/assets/images/<file>` returning HTTP `404` under Flask standalone ports. | Aliased `/assets/images/<path:filename>` to the strict 16-file allowlist handler (`media()`), achieving `200 OK` across all preserved static demos while maintaining zero directory traversal surface. |

---

## Remaining Architectural Constraints

- **Rate Limiter Storage:** `_BUCKETS` in `app/security.py` is an in-process thread-safe dictionary (with stale-bucket pruning at `>= 1000` keys). Multi-worker WSGI deployments (`gunicorn -w 4`) do not share buckets unless backed by Redis/reverse-proxy rate limits.
- **SQLite Concurrency:** Default SQLite DB fits local development and low-concurrency single-instance demos (`BEGIN IMMEDIATE` locks in `08-events`); high-write multi-worker production requires `DATABASE_URL` pointed at PostgreSQL.
- **Runtime Dependencies:** `gunicorn` / `waitress` are not pre-installed in the local offline Python environment (WSGI entry points `wsgi.py` are provided and verified syntactically).
---

**Created & Developed by P. Prasad** — *"Designed, Built & Developed with passion by P. Prasad."*
