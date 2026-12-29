"""Environment-based configuration shared by all MiniBuild 50 Flask applications."""
import os
from datetime import timedelta
from pathlib import Path

from .settings import APP_NAME, APP_PORT, APP_SLUG

BASE_DIR = Path(__file__).resolve().parent.parent
INSTANCE_DIR = BASE_DIR / "instance"
INSTANCE_DIR.mkdir(parents=True, exist_ok=True)

_INSECURE_SECRET_MARKERS = (
    "change-me",
    "dev-only-",
    "test-secret-key",
    "replace-in-production",
)


def _parse_csv_env(name):
    raw = os.environ.get(name, "").strip()
    if not raw:
        return None
    values = [item.strip() for item in raw.split(",") if item.strip()]
    return values or None


def validate_production_config(config):
    """Fail fast when production runs with weak or missing security configuration."""
    if config.get("DEBUG"):
        raise RuntimeError("DEBUG must be disabled in production.")
    secret = str(config.get("SECRET_KEY") or "")
    if len(secret) < 32 or any(marker in secret for marker in _INSECURE_SECRET_MARKERS):
        raise RuntimeError(
            "MINIBUILD_SECRET_KEY must be set to a random secret of at least 32 characters in production."
        )


class Config:
    APP_NAME = APP_NAME
    APP_SLUG = APP_SLUG
    APP_PORT = APP_PORT

    ENV = (os.environ.get("APP_ENV") or os.environ.get("FLASK_ENV") or "development").lower()
    DEBUG = False
    TESTING = False

    # Development fallback only. ProductionConfig rejects weak or placeholder keys.
    SECRET_KEY = os.environ.get("MINIBUILD_SECRET_KEY") or f"dev-only-{APP_SLUG}-replace-in-production"
    SQLALCHEMY_DATABASE_URI = os.environ.get("DATABASE_URL") or f"sqlite:///{INSTANCE_DIR / (APP_SLUG + '.db')}"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    MAX_CONTENT_LENGTH = int(os.environ.get("MAX_CONTENT_LENGTH", str(1024 * 1024)))

    WTF_CSRF_ENABLED = True
    WTF_CSRF_HEADER_NAME = "X-CSRFToken"
    WTF_CSRF_TIME_LIMIT = 3600
    WTF_CSRF_SSL_STRICT = os.environ.get("WTF_CSRF_SSL_STRICT", "1") == "1"

    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = "Lax"
    SESSION_COOKIE_SECURE = os.environ.get("SESSION_COOKIE_SECURE", "0") == "1"
    PERMANENT_SESSION_LIFETIME = timedelta(hours=8)

    LOGIN_RATE_MAX = 5
    LOGIN_RATE_WINDOW = 60
    TRUSTED_HOSTS = _parse_csv_env("TRUSTED_HOSTS")
    LOG_DIR = Path(os.environ.get("LOG_DIR") or str(INSTANCE_DIR / "logs"))
    LOG_LEVEL = os.environ.get("LOG_LEVEL", "INFO").upper()
    SEND_FILE_MAX_AGE_DEFAULT = 3600
    JSON_SORT_KEYS = False


class DevelopmentConfig(Config):
    ENV = "development"
    DEBUG = os.environ.get("FLASK_DEBUG", "0") == "1"
    SESSION_COOKIE_SECURE = os.environ.get("SESSION_COOKIE_SECURE", "0") == "1"


class TestingConfig(Config):
    ENV = "testing"
    TESTING = True
    DEBUG = False
    SECRET_KEY = "test-secret-key-not-for-production"
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    WTF_CSRF_ENABLED = False
    SESSION_COOKIE_SECURE = False
    TRUSTED_HOSTS = None


TestConfig = TestingConfig


class ProductionConfig(Config):
    ENV = "production"
    DEBUG = False
    TESTING = False
    SESSION_COOKIE_SECURE = os.environ.get("SESSION_COOKIE_SECURE", "1") == "1"


CONFIG_MAP = {
    "development": DevelopmentConfig,
    "testing": TestingConfig,
    "production": ProductionConfig,
}


def get_config_class(env_name=None):
    name = (env_name or os.environ.get("APP_ENV") or os.environ.get("FLASK_ENV") or "development").strip().lower()
    return CONFIG_MAP.get(name, DevelopmentConfig)
