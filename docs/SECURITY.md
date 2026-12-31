# Security Documentation — MiniBuild 50 Premium Edition

## Controls implemented

| Control | Implementation | Verification |
| --- | --- | --- |
| Password hashing | `werkzeug.security.generate_password_hash(..., method="scrypt")`; raw passwords never stored or logged | pytest: registered/login password hashes differ from plaintext and validate with `check_password` |
| Session security | `SESSION_COOKIE_HTTPONLY=True`, `SESSION_COOKIE_SAMESITE="Lax"`, optional `SESSION_COOKIE_SECURE=1`, 8-hour `PERMANENT_SESSION_LIFETIME`, server-side `_login_at` expiry check, `session.clear()` on login and logout | pytest: auth/session tests; config inspection |
| CSRF | Flask-WTF `CSRFProtect`, `GET /api/csrf` token exchange, `X-CSRFToken` header required for state-changing API calls; session cleared on login so a fresh token is returned by `/api/auth/login` and `/api/auth/register` | pytest: CSRF-enabled client rejects requests without valid token and accepts with fresh token |
| Login rate limiting | In-memory sliding window, 5 attempts / 60 s / IP, returns HTTP 429 with `Retry-After`; generic `Invalid email or password.` avoids user enumeration | pytest: five failures then 429 even with correct password |
| Role-based authorization | `roles_required("admin", "staff")` and `login_required` decorators on every admin endpoint; self-registration always creates `customer` | pytest: anonymous 401, customer 403, staff limited to staff endpoints, admin full access |
| Account status | `User.is_active` checked at login and on every session resolution; disabled accounts get 403 and session cleared | pytest: inactive account rejected |
| Server-side validation | Central `validate()` with required/type/length/range/allowed/email rules; `json_body()` rejects non-object JSON; field-level error map in JSON envelope | pytest: invalid email, short strings, bad enums, non-JSON payloads |
| SQL injection prevention | SQLAlchemy ORM / parameterized queries only; no string-concatenated SQL | code review + ORM tests |
| File / media safety | `/media/<filename>` restricted to a 16-name allowlist of local JPEGs and rejects path separators; `/demo/<filename>` restricted to `index.html`, `style.css`, `script.js`; no arbitrary upload endpoint | pytest: path traversal returns 404 |
| Consistent API errors | `/api/*` error envelope `{error, message, fields?}` for 400/401/403/404/405/409/413/429 | pytest: error envelope assertions |
| Password/t secret exposure | `User.to_dict()` exposes only id, name, email, role, is_active, created_at; environment-based `MINIBUILD_SECRET_KEY` with `.env.example` and `.gitignore` for `.env` and `instance/` | code review + tests |

## Configuration for a shared environment

```bat
set MINIBUILD_SECRET_KEY=<unique randomly generated 32+ byte value>
set SESSION_COOKIE_SECURE=1
set DATABASE_URL=sqlite:///instance/app.db
```

Never commit real secrets. `instance/` and `.env` are gitignored. Demo credentials (`admin@minibuild.local` / `AdminPass123!`, `staff@minibuild.local` / `StaffPass123!`, `customer@minibuild.local` / `CustomerPass123!`) are for local demonstration only and should be rotated or removed before any shared deployment.

## Known limitations — do not claim production readiness

- **Audit update:** Subsequent enterprise remediation added `ProductionConfig` fail-fast secret enforcement, HTTP defense-in-depth headers + CSP (`script-src 'self'`), rotating file audit telemetry, public PII redaction (`02`, `03`, `09`), atomic voucher/stock checks (`04`, `06`), CSV formula injection prevention (`csv_safe()`), and `wsgi.py` entry points. See [`SECURITY_AUDIT.md`](SECURITY_AUDIT.md), [`SECURITY_REMEDIATION.md`](SECURITY_REMEDIATION.md), and [`SECURITY_TEST_REPORT.md`](SECURITY_TEST_REPORT.md).
- Flask's built-in development server should not be exposed directly without WSGI (`wsgi.py` + `gunicorn`/`waitress`) behind TLS (`SESSION_COOKIE_SECURE=1`).
- The built-in rate limiter (`_BUCKETS`) is in-memory and per-process; multi-worker deployments require Redis or reverse-proxy rate limiting.
- Email delivery, payment processing and external integrations remain simulated; dependency scanning (`pip-audit`/`bandit`) requires an online CI pipeline or dedicated security scanner.

Security claims in this repository are limited to the controls listed above and the automated tests executed in `docs/TESTING.md`.
---

**Created & Developed by P. Prasad** — *"Designed, Built & Developed with passion by P. Prasad."*
