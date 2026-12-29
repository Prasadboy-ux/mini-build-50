"""Demo seed command: creates role accounts and app-specific sample records."""
import click
from flask.cli import with_appcontext

from .extensions import db
from .models import User

DEMO_ACCOUNTS = [
    ("Admin", "admin@minibuild.local", "AdminPass123!", "admin"),
    ("Staff", "staff@minibuild.local", "StaffPass123!", "staff"),
    ("Alex Morgan", "customer@minibuild.local", "CustomerPass123!", "customer"),
]


def ensure_users():
    created = []
    for name, email, password, role in DEMO_ACCOUNTS:
        user = db.session.query(User).filter(User.email == email).first()
        if user is None:
            user = User(name=name, email=email, role=role, is_active=True)
            user.set_password(password)
            db.session.add(user)
            created.append(email)
    db.session.flush()
    return created


@click.command("seed")
@with_appcontext
def seed_command():
    """Populate demo users and domain sample data (idempotent)."""
    created = ensure_users()
    from .domain_seed import seed_domain
    added = seed_domain()
    db.session.commit()
    click.echo(f"Seeded {len(created)} new user account(s) and {added} domain record(s).")
