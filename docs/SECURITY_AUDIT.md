# Security Audit — MiniBuild 50 (Volume One & Premium Edition)

## Scope

Comprehensive application-security inspection of the root static Showcase (`index.html`, `404.html`, `css/`, `js/`), `backend_core/`, `tools/setup_core.py`, and all ten implemented Flask + SQLite web applications (`projects/01-cafe-brand` through `projects/10-analytics`).

**Summary:** The baseline codebase already incorporated strong primitives (`werkzeug` `scrypt` password hashing, `Flask-WTF` CSRF tokens on API endpoints, ORM-parameterized queries, `HttpOnly`/`SameSite=Lax` cookies, and strict image/demo allowlists). However, pre-remediation inspection identified **3 High**, **5 Medium**, and **3 Low** findings primarily around anonymous endpoint PII exposure, spreadsheet formula injection in CSV exports, non-atomic concurrency spots, missing production configuration enforcement, and absent HTTP security headers / CSP / audit logging. All identified High and Medium findings have been remediated and verified in automated suites (see [`SECURITY_REMEDIATION.md`](SECURITY_REMEDIATION.md) and [`SECURITY_TEST_REPORT.md`](SECURITY_TEST_REPORT.md)).

---

## Pre-Remediation Findings Register

| ID | Severity | Component | Finding Description | Status |
| :--- | :--- | :--- | :--- | :--- |
| SEC-01 | **High** | `03-reservations` (`GET /api/availability`) | Unauthenticated `/api/availability` returned full `Reservation.to_dict()`, leaking `customer_id`, `customer_name`, `customer_email`, `customer_phone`, and guest `notes` to anonymous visitors. | **Fixed & Verified** |
| SEC-02 | **High** | `02-digital-menu` (`GET /api/orders/<code>`) | Sequential tracking codes (`VER-1001`+) allowed anonymous callers to retrieve `customer_name`, `customer_email`, and free-text `notes`. | **Fixed & Verified** |
| SEC-03 | **High** | `09-catering` (`GET /api/quotes/<code>`) | Public quotation tracker exposed client `customer` object (`name`, `email`, `phone`, `company`, `customer_id`, `notes`) on sequential quote codes without staff/admin auth. | **Fixed & Verified** |
| SEC-04 | **Medium** | `backend_core/config.py`, `projects/*/app.py` | Default `Config` fell back silently to hardcoded `"dev-only-..."` secret keys with no fail-fast `ProductionConfig`; all ten `app.py` entry points passed `debug=True` unconditionally; `MAX_CONTENT_LENGTH` was unset. | **Fixed & Verified** |
| SEC-05 | **Medium** | `backend_core/__init__.py` | Missing HTTP defense-in-depth response headers (`Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cache-Control: no-store` on `/api/*`, optional `HSTS`) and missing global unhandled `Exception`/`SQLAlchemyError` rollback handlers. | **Fixed & Verified** |
| SEC-06 | **Medium** | `05-pos`, `06-inventory`, `10-analytics` CSV exports | User-controlled/merchant strings exported via Python `csv.writer` without neutralizing leading spreadsheet formula triggers (`=`, `+`, `-`, `@`, `\t`, `\r` — CWE-1236). | **Fixed & Verified** |
| SEC-07 | **Medium** | `04-loyalty` (`use_voucher`), `06-inventory` (`record_movement`), `08-events` (`cancel_registration`) | Read-then-write ORM checks in `use_voucher` and `record_movement` risked TOCTOU double-redemption or negative stock under concurrent requests; `cancel_registration` lacked explicit `try/except: db.session.rollback()`. | **Fixed & Verified** |
| SEC-08 | **Medium** | `backend_core/auth.py` & `security.py` | `/api/auth/register` accepted whitespace-only passwords (`strip: False` with `min_len: 8`) and lacked rate limiting; in-memory `_BUCKETS` lacked stale-key pruning; public submission/lookup routes (`01`, `02`, `03`, `08`, `09`, `10`) lacked explicit throttling. | **Fixed & Verified** |
| SEC-09 | **Medium** | `backend_core/__init__.py` | `/demo/index.html` preserved HTML resolved `../../assets/images/...` to `/assets/images/<file>` resulting in `404` when served from Flask; `/health/ready` DB readiness probe and rotating structured logs were absent. | **Fixed & Verified** |
| SEC-10 | **Low** | `backend_core/__init__.py` (`templates/error.html` & dynamic JS styles) | Inline `style=` attributes require `'unsafe-inline'` in `style-src` while keeping strict `script-src 'self'`; local Flask single-process `_BUCKETS` rate limiter is non-distributed across workers. | **Documented** |
| SEC-11 | **Low** | Root workspace | Stale browser `debug.log` file existed in root directory. | **Removed & Ignored** |

---

## Domain Authorization Matrix (Verified Across `01`–`10`)

| Endpoint Group | Anonymous | `customer` | `staff` | `admin` | Enforcement |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `GET /`, `/health`, `/health/ready`, `/api/csrf`, `/api/auth/session` | Allow | Allow | Allow | Allow | Read-only status & session probe |
| `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout` | Allow (throttled) | Allow (throttled) | Allow (throttled) | Allow (throttled) | Rate limited (`5/60s` login, `10/60s` register), scrypt verify, self-reg fixed to `customer` |
| Public read catalogs (`01`, `02`, `07`, `08`, `09`, `10`) | Allow | Allow | Allow | Allow | Active/published items only; PII redacted on `02`/`03`/`09` public lookups |
| Public submissions (`01` inquiries, `02` orders, `03` reservations, `08` event bookings/cancels, `09` quote creation) | Allow (throttled) | Allow (throttled) | Allow (throttled) | Allow (throttled) | Server calculates totals/taxes/conflict rules; email verification on `08` lookup/cancel |
| Member self-service (`04 /api/loyalty/*`, `07 /api/subscriptions/*`) | **401** | Own records only (`403` otherwise) | View/Manage (`403` restricted admin) | Full | `@login_required` + explicit `sub.user_id == current_user().id` ownership guard |
| Staff operations (`01`–`10` order status, loyalty earn/use voucher, POS till/closing, inventory ledger/PO, event roster, catering stage, analytics sales) | **401** | **403** | Allow | Allow | `@roles_required("admin", "staff")` |
| Admin catalog & configuration (`01`–`10` `/api/admin/products`, `categories`, `modifiers`, `rewards`, `discounts`, `suppliers`, `ingredients`, `plans`, `events`, `packages`, `tables`, `void` sales) | **401** | **403** | **403** | Allow | `@roles_required("admin")` |
---

**Created & Developed by P. Prasad** — *"Designed, Built & Developed with passion by P. Prasad."*
