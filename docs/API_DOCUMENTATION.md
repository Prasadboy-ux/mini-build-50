# API Documentation — MiniBuild 50

Every MiniBuild 50 Flask application exposes a standalone JSON API under `/api/*` plus shared infrastructure endpoints (`/` UI, `/health`, `/health/ready`, `/media/<filename>`, `/demo/<filename>`).

---

## Response & Error Conventions

- **Content-Type:** `application/json` across `/api/*` (`text/csv` on `.csv` export endpoints; `no-store` Cache-Control on `/api/*`).
- **CSRF Requirement:** Every state-changing request (`POST`, `PUT`, `PATCH`, `DELETE`) requires a valid Flask-WTF `X-CSRFToken` header obtained from `GET /api/csrf`, `POST /api/auth/login`, `POST /api/auth/register`, or `GET /api/auth/session`.
- **Standard Error Envelope:**
```json
{
  "error": "validation_error",
  "message": "Please correct the highlighted fields.",
  "fields": {
    "email": "Enter a valid email address."
  }
}
```
- **HTTP Status Codes:** `200 OK`, `201 Created`, `400 Validation/CSRF Error`, `401 authentication_required`, `403 forbidden`, `404 not_found`, `405 method_not_allowed`, `409 conflict / duplicate / state_conflict`, `413 payload_too_large (> 1 MiB)`, `429 rate_limited` (with `Retry-After`), `500 database_error / internal_error` (rollback enforced, no stack trace leaked), `503 database_unavailable` (`/health/ready`).

---

## Shared Core Endpoints (`01`–`10`)

| Method & Path | Auth | Purpose & Key Notes |
| :--- | :--- | :--- |
| `GET /health` | Public | Liveness check (`{"status": "ok", "app": "<slug>"}`), CORS `*` enabled for showcase status indicators. |
| `GET /health/ready` | Public | Database readiness probe executing `SELECT 1` (`200 ready` or `503 database_unavailable`). |
| `GET /api/csrf` | Public | Issues a fresh session-bound `csrf_token`. |
| `GET /api/auth/session` | Public | Non-error page boot check returning `{"user": <dict\|null>, "csrf_token": <str\|null>}`. |
| `POST /api/auth/register` | Public (10/60s) | Creates `customer` user with scrypt hash; rejects blank/short passwords and duplicate emails (`409`). |
| `POST /api/auth/login` | Public (5/60s) | Authenticates credentials, clears prior session against session fixation, issues fresh session + CSRF token. |
| `POST /api/auth/logout` | Public | Clears session completely and logs sign-out telemetry. |
| `GET /api/auth/me` | `@login_required` | Returns current authenticated user profile (`401` if unauthenticated). |
| `GET /media/<filename>`<br>`GET /assets/images/<filename>` | Public | Serves allowlisted 16 JPEG photographs with `max_age=3600`; rejects traversal (`/` or `\`) with `404`. |
| `GET /demo/<filename>` | Public | Serves preserved Volume One `index.html`, `style.css`, or `script.js`. |

---

## Per-Application Domain Endpoints (`01`–`10`)

| App | Public Endpoints | Authenticated (`customer` / `staff` / `admin`) |
| :--- | :--- | :--- |
| `01-cafe-brand` | `GET /api/content`, `POST /api/inquiries` (throttled) | Staff/Admin: `GET /api/admin/inquiries`, `PATCH /api/admin/inquiries/<id>`, `GET /api/admin/content`<br>Admin: `POST/PUT/DELETE /api/admin/{sections,highlights,gallery}` |
| `02-digital-menu` | `GET /api/catalog`, `POST /api/orders` (throttled, server totals), `GET /api/orders/<code>` (redacted PII when unauthenticated) | Staff/Admin: `GET /api/admin/orders`, `PATCH /api/admin/orders/<id>`, `GET /api/admin/catalog`<br>Admin: categories, products & modifier group/option CRUD |
| `03-reservations` | `GET /api/availability` (guest PII redacted when anonymous), `POST /api/reservations` (throttled, conflict-checked) | Staff/Admin: `GET /api/admin/reservations`, `PATCH /api/admin/reservations/<id>`<br>Admin: `GET/POST/PATCH /api/admin/tables` |
| `04-loyalty` | Public catalogue routes | Member (`@login_required`): `GET /api/loyalty/me`, `POST /api/loyalty/redeem`, `GET /api/loyalty/vouchers`<br>Staff/Admin: `POST /api/loyalty/earn`, `POST /api/loyalty/vouchers/use` (atomic), `GET /api/admin/{members,vouchers}`<br>Admin: reward CRUD (`/api/admin/rewards`) |
| `05-pos` | `GET /api/products` | Staff/Admin: `POST /api/sales`, `GET /api/sales`, `GET /api/sales/<id>`, `GET /api/closing`, `GET /api/closing/export.csv` (`csv_safe`)<br>Admin: `POST /api/sales/<id>/void`, product & discount CRUD |
| `06-inventory` | None (operational portal) | Staff/Admin: `GET /api/inventory`, `GET/POST /api/stock/movements` (atomic negative-floor check), `GET/POST /api/admin/purchases`, `POST /api/admin/purchases/<id>/receive`, `GET /api/inventory/export.csv` (`csv_safe`)<br>Admin: supplier & ingredient CRUD |
| `07-subscription` | `GET /api/catalog`, `POST /api/pricing` | Member (`@login_required`): `GET /api/subscriptions/me`, `POST /api/subscriptions`, `PATCH /api/subscriptions/<id>` (strict owner-or-staff check)<br>Staff/Admin: `GET /api/admin/subscriptions`, `POST /api/admin/subscriptions/<id>/renew`, `GET /api/admin/invoices`<br>Admin: coffee product & plan CRUD |
| `08-events` | `GET /api/events`, `POST /api/registrations` (lock + `BEGIN IMMEDIATE`), `GET /api/registrations/<code>?email=...`, `POST /api/registrations/<code>/cancel` (lock + email check + rollback) | Staff/Admin & Admin: event roster, attendance, and workshop CRUD (`/api/admin/events*`) |
| `09-catering` | `GET /api/catalog` (`package`/`addon`), `POST /api/quotes/calculate`, `POST /api/quotes`, `GET /api/quotes/<code>` (redacts `customer` PII when anonymous) | Staff/Admin: `GET /api/admin/quotes`, `PATCH /api/admin/quotes/<id>/stage`<br>Admin: package & add-on CRUD |
| `10-analytics` | `GET /api/analytics`, `GET /api/analytics/export.csv` (`csv_safe`, throttled), `GET /api/products` | Staff/Admin: `GET /api/inventory/indicators`, `GET/POST /api/admin/sales` (rollback protected)<br>Admin: analytics product CRUD |
---

**Created & Developed by P. Prasad** — *"Designed, Built & Developed with passion by P. Prasad."*
