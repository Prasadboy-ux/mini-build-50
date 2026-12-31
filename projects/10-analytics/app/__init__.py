"""MiniBuild 50 Flask application factory (shared core, copied per project)."""
import logging
from logging.handlers import RotatingFileHandler
from pathlib import Path

from flask import (
    Flask,
    jsonify,
    redirect,
    render_template,
    request,
    send_from_directory,
)
from flask_wtf.csrf import generate_csrf
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from werkzeug.exceptions import HTTPException

from .config import (
    BASE_DIR,
    ProductionConfig,
    get_config_class,
    validate_production_config,
)
from .extensions import csrf, db, migrate
from .security import ValidationError, api_error

ASSETS_IMAGES = BASE_DIR.parent.parent / "assets" / "images"
DEMO_FILES = {"index.html", "style.css", "script.js"}
CSP_POLICY = (
    "default-src 'self'; "
    "script-src 'self'; "
    "style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data:; "
    "font-src 'self'; "
    "connect-src 'self'; "
    "object-src 'none'; "
    "base-uri 'self'; "
    "form-action 'self'; "
    "frame-ancestors 'self'"
)


def _configure_logging(app):
    """Attach a rotating structured log handler for non-test runs."""
    level_name = str(app.config.get("LOG_LEVEL", "INFO")).upper()
    level = getattr(logging, level_name, logging.INFO)
    app.logger.setLevel(level)
    if app.config.get("TESTING"):
        return

    slug = app.config.get("APP_SLUG", "minibuild")
    formatter = logging.Formatter(f"%(asctime)s %(levelname)s [{slug}] %(name)s: %(message)s")
    log_dir = Path(app.config.get("LOG_DIR") or (BASE_DIR / "instance" / "logs"))
    try:
        log_dir.mkdir(parents=True, exist_ok=True)
        log_path = log_dir / f"{slug}.log"
        has_file_handler = any(
            isinstance(h, RotatingFileHandler) and Path(getattr(h, "baseFilename", "")) == log_path
            for h in app.logger.handlers
        )
        if not has_file_handler:
            file_handler = RotatingFileHandler(log_path, maxBytes=1_000_000, backupCount=5, encoding="utf-8")
            file_handler.setLevel(level)
            file_handler.setFormatter(formatter)
            app.logger.addHandler(file_handler)
    except OSError:
        pass


def create_app(config_class=None):
    selected_config = config_class or get_config_class()
    app = Flask(
        __name__,
        template_folder=str(BASE_DIR / "templates"),
        static_folder=str(BASE_DIR / "static"),
    )
    app.config.from_object(selected_config)

    if selected_config is ProductionConfig or str(app.config.get("ENV", "")).lower() == "production":
        validate_production_config(app.config)

    _configure_logging(app)

    db.init_app(app)
    migrate.init_app(app, db, directory=str(BASE_DIR / "migrations"))
    csrf.init_app(app)

    from . import models  # noqa: F401 - register models with SQLAlchemy/Migrate
    from .auth import auth_bp
    from .routes import api_bp
    from .seed import seed_command

    app.register_blueprint(auth_bp)
    app.register_blueprint(api_bp)
    app.cli.add_command(seed_command)

    app.logger.info("startup app=%s env=%s", app.config["APP_SLUG"], app.config.get("ENV", "development"))

    @app.after_request
    def apply_security_headers(response):
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        response.headers.setdefault("Cross-Origin-Opener-Policy", "same-origin")
        response.headers.setdefault("Content-Security-Policy", CSP_POLICY)
        if app.config.get("SESSION_COOKIE_SECURE") or request.is_secure:
            response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        if request.path.startswith("/api/"):
            response.headers.setdefault("Cache-Control", "no-store")
            response.headers.setdefault("Pragma", "no-cache")
        return response

    @app.errorhandler(ValidationError)
    def handle_validation(exc):
        return api_error(400, "validation_error", exc.message, fields=exc.fields)

    @app.errorhandler(HTTPException)
    def handle_http(exc):
        if request.path.startswith("/api/"):
            codes = {400: "bad_request", 401: "authentication_required", 403: "forbidden",
                     404: "not_found", 405: "method_not_allowed", 409: "conflict",
                     413: "payload_too_large", 422: "unprocessable_entity", 429: "rate_limited"}
            return api_error(exc.code, codes.get(exc.code, "http_error"), exc.description)
        return render_template("error.html", code=exc.code, message=exc.description), exc.code

    @app.errorhandler(IntegrityError)
    def handle_integrity_error(_exc):
        db.session.rollback()
        app.logger.warning("integrity_error method=%s path=%s", request.method, request.path)
        if request.path.startswith("/api/"):
            return api_error(409, "conflict", "This operation conflicts with an existing record.")
        return render_template("error.html", code=409, message="This operation conflicts with an existing record."), 409

    @app.errorhandler(SQLAlchemyError)
    def handle_sqlalchemy_error(exc):
        db.session.rollback()
        app.logger.error("database_error type=%s method=%s path=%s", type(exc).__name__, request.method, request.path)
        if request.path.startswith("/api/"):
            return api_error(500, "database_error", "A database error occurred while processing the request.")
        return render_template("error.html", code=500, message="A database error occurred while processing your request."), 500

    @app.errorhandler(Exception)
    def handle_unexpected_error(exc):
        if isinstance(exc, HTTPException):
            return handle_http(exc)
        db.session.rollback()
        app.logger.exception("unhandled_exception method=%s path=%s", request.method, request.path)
        if request.path.startswith("/api/"):
            return api_error(500, "internal_error", "An unexpected internal error occurred.")
        return render_template("error.html", code=500, message="An unexpected internal error occurred."), 500

    @app.get("/")
    def index():
        return render_template(
            "index.html",
            app_name=app.config["APP_NAME"],
            app_slug=app.config["APP_SLUG"],
            demo_url="/demo/index.html",
        )

    @app.get("/health")
    def health():
        response = jsonify({"status": "ok", "app": app.config["APP_SLUG"]})
        response.headers["Access-Control-Allow-Origin"] = "*"
        return response

    @app.get("/health/ready")
    def health_ready():
        try:
            db.session.execute(db.text("SELECT 1"))
            return {"status": "ready", "app": app.config["APP_SLUG"], "database": "ok"}
        except SQLAlchemyError:
            db.session.rollback()
            return api_error(503, "database_unavailable", "Database readiness check failed.")

    @app.get("/api/csrf")
    def csrf_token():
        return {"csrf_token": generate_csrf()}

    @app.get("/media/<path:filename>")
    @app.get("/assets/images/<path:filename>")
    def media(filename):
        if "/" in filename or "\\" in filename or filename not in {"hero-espresso.jpg", "espresso-bar.jpg",
            "coffee-flatlay.jpg", "catering.jpg", "iced-latte.jpg", "event-hall.jpg", "coffee-cup.jpg",
            "coffee-roast.jpg", "pour-over.jpg", "cafe-interior.jpg", "coffee-beans.jpg", "workshop.jpg",
            "brunch-table.jpg", "cafe-bar.jpg", "pastry.jpg", "latte-art.jpg"}:
            return api_error(404, "not_found", "Image not found.")
        return send_from_directory(ASSETS_IMAGES, filename, max_age=3600)

    @app.get("/demo")
    def demo_root():
        return redirect("/demo/index.html")

    @app.get("/demo/<path:filename>")
    def demo_file(filename):
        if "/" in filename or "\\" in filename or filename not in DEMO_FILES:
            return api_error(404, "not_found", "Demo file not found.")
        return send_from_directory(BASE_DIR, filename)

    return app
