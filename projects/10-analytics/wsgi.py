"""Sable & Ember Analytics — Production WSGI entry point."""
from app import create_app
from app.config import get_config_class

application = create_app(get_config_class())
app = application
