# Deployment Guide — MiniBuild 50

Each application (`01-cafe-brand` through `10-analytics`) is self-contained inside `projects/<slug>/` with its own `wsgi.py`, `requirements.txt`, `.env.example`, and `migrations/` directory.

---

## 1. Local Development Run

```bash
cd projects/01-cafe-brand
python -m pip install -r requirements.txt
python -m flask --app app db upgrade
python -m flask --app app seed
python app.py
# Open http://127.0.0.1:5101
```

Ports allocated across applications: `01` → `5101`, `02` → `5102`, ..., `10` → `5110`. By default, `app.py` binds `127.0.0.1` with `debug=False` unless `FLASK_DEBUG=1` is explicitly exported.

---

## 2. Production Configuration

Before starting under `FLASK_ENV=production` (`ProductionConfig`), export required environment variables:

```bash
export FLASK_ENV=production
export FLASK_DEBUG=0
export MINIBUILD_SECRET_KEY="$(python -c 'import secrets; print(secrets.token_urlsafe(48))')"
export SESSION_COOKIE_SECURE=1
export DATABASE_URL="postgresql+psycopg://user:pass@db-host:5432/cafe_db" # or sqlite:///instance/app.db
export TRUSTED_HOSTS="app.example.com"
```

`create_app(get_config_class())` invokes `validate_production_config()` at boot and refuses to start if `DEBUG=True`, `MINIBUILD_SECRET_KEY` is shorter than 32 characters, or any placeholder substring (`change-me`, `dev-only-`, `replace-in-production`) is present.

---

## 3. WSGI Server Execution

Every project includes a dedicated `wsgi.py` exposing `application` and `app`:

**Linux / Containers (Gunicorn — add `gunicorn>=22,<24` to environment):**
```bash
cd projects/01-cafe-brand
python -m flask --app wsgi db upgrade
gunicorn --bind 127.0.0.1:5101 --workers 1 --threads 4 --access-logfile - wsgi:application
```

**Windows Server (Waitress — add `waitress>=3,<4` to environment):**
```powershell
cd projects\01-cafe-brand
python -m flask --app wsgi db upgrade
waitress-serve --listen=127.0.0.1:5101 wsgi:application
```

> **Note:** Keep `--workers 1 --threads 4` when running SQLite and the built-in in-process rate limiter. Move session/rate-limit storage to Redis and point `DATABASE_URL` to PostgreSQL before scaling beyond 1 worker process.

---

## 4. Reverse Proxy, TLS & Static Assets

Place Nginx, Caddy, or Traefik in front of WSGI to handle TLS termination and forward standard proxy headers:
- Terminate HTTPS at port `443` and set `SESSION_COOKIE_SECURE=1` (enables HSTS automatically).
- Optionally serve `projects/<slug>/static/` and `assets/images/` directly from the reverse proxy while routing `/` and `/api/*` to WSGI.
- Monitor `/health` (liveness) and `/health/ready` (Executes SQL `SELECT 1`; returns HTTP `503` if database connectivity fails).
---

**Created & Developed by P. Prasad** — *"Designed, Built & Developed with passion by P. Prasad."*
