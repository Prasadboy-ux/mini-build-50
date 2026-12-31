"""Copy the reusable backend core into every project without cross-project coupling.

Run from the repository root:  py -3 tools/setup_core.py
Existing application-specific files are never overwritten.
"""
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CORE = ROOT / "backend_core"

PROJECTS = [
    ("01-cafe-brand", "Aurelia Coffee House", 5101),
    ("02-digital-menu", "Verde Kitchen & Coffee", 5102),
    ("03-reservations", "The Marble Room", 5103),
    ("04-loyalty", "Kin & Kettle", 5104),
    ("05-pos", "Counter OS", 5105),
    ("06-inventory", "Mill & Stock", 5106),
    ("07-subscription", "Solstice Roast Club", 5107),
    ("08-events", "Atelier Pour", 5108),
    ("09-catering", "Grand Table Catering", 5109),
    ("10-analytics", "Sable & Ember Analytics", 5110),
]

CORE_FILES = ["__init__.py", "config.py", "core_models.py", "extensions.py", "security.py", "auth.py", "seed.py"]


def write_if_missing(path: Path, content: str):
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")


def main():
    for slug, name, port in PROJECTS:
        proj = ROOT / "projects" / slug
        app_pkg = proj / "app"
        app_pkg.mkdir(parents=True, exist_ok=True)
        for fname in CORE_FILES:
            shutil.copyfile(CORE / fname, app_pkg / fname)

        write_if_missing(app_pkg / "settings.py",
                         f'APP_SLUG = "{slug}"\nAPP_NAME = "{name}"\nAPP_PORT = {port}\n')
        write_if_missing(app_pkg / "models.py",
                         "from .core_models import User, utcnow  # noqa: F401\n"
                         "from .domain_models import *  # noqa: F401,F403\n")
        write_if_missing(app_pkg / "domain_models.py",
                         '"""Application-specific SQLAlchemy models."""\nfrom .extensions import db\n')
        write_if_missing(app_pkg / "domain_seed.py",
                         '"""Application-specific demo seed data."""\ndef seed_domain():\n    return 0\n')
        write_if_missing(app_pkg / "routes.py",
                         'from flask import Blueprint\napi_bp = Blueprint("api", __name__, url_prefix="/api")\n')
        write_if_missing(proj / "app.py",
                         f'"""{name} — Premium Edition Flask entry point."""\n'
                         "import os\nfrom app import create_app\n\n"
                         "app = create_app()\n\n"
                         'if __name__ == "__main__":\n'
                         '    debug_enabled = os.environ.get("FLASK_DEBUG", "0") == "1"\n'
                         '    host = os.environ.get("HOST", "127.0.0.1")\n'
                         '    app.run(host=host, port=int(os.environ.get("PORT", "{port}")), debug=debug_enabled)\n')
        write_if_missing(proj / "wsgi.py",
                         f'"""{name} — Production WSGI entry point."""\n'
                         "from app import create_app\n"
                         "from app.config import get_config_class\n\n"
                         "application = create_app(get_config_class())\n"
                         "app = application\n")
        write_if_missing(proj / "requirements.txt",
                         "Flask>=3.1,<4\nFlask-SQLAlchemy>=3.1,<4\nFlask-Migrate>=4.1,<5\n"
                         "Flask-WTF>=1.3,<2\nWerkzeug>=3.1,<4\nSQLAlchemy>=2.0,<3\n")
        write_if_missing(proj / ".env.example",
                         "# Copy to .env for local overrides; set FLASK_ENV=production in live deployments.\n"
                         "FLASK_ENV=development\n"
                         "FLASK_DEBUG=0\n"
                         "MINIBUILD_SECRET_KEY=replace-with-at-least-32-random-characters\n"
                         "# DATABASE_URL=sqlite:///instance/app.db\n"
                         "SESSION_COOKIE_SECURE=0\n"
                         "# TRUSTED_HOSTS=127.0.0.1,localhost\n")
        write_if_missing(proj / ".gitignore", "instance/\n__pycache__/\n*.pyc\n.env\n.env.*\n!.env.example\n.pytest_cache/\n*.log\n")
        (proj / "templates").mkdir(exist_ok=True)
        (proj / "static").mkdir(exist_ok=True)
        (proj / "tests").mkdir(exist_ok=True)
        write_if_missing(proj / "templates" / "error.html",
                         '<!doctype html><html lang="en"><meta charset="utf-8">'
                         '<meta name="viewport" content="width=device-width,initial-scale=1">'
                         '<title>Error {{ code }}</title>'
                         '<body style="font-family:system-ui;background:#12100E;color:#F4EEE4;'
                         'display:grid;place-items:center;min-height:100vh;margin:0">'
                         '<main style="max-width:440px;padding:32px">'
                         '<p style="color:#D08A55;letter-spacing:.2em;font-size:11px">ERROR {{ code }}</p>'
                         '<h1 style="font-weight:400;font-size:2.4rem;margin:0 0 12px">Something went wrong.</h1>'
                         '<p style="color:#A89D90">{{ message }}</p>'
                         '<a href="/" style="color:#D08A55">Return home →</a></main></body></html>\n')
        write_if_missing(proj / "tests" / "__init__.py", "")
        print("Core ready:", slug, "port", port)


if __name__ == "__main__":
    main()
