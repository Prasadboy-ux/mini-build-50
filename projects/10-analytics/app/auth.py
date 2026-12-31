"""Session authentication, role-based authorization and account endpoints."""
import functools
from datetime import datetime, timedelta

from flask import Blueprint, current_app, request, session
from flask_wtf.csrf import generate_csrf

from .extensions import db
from .models import User, utcnow
from .security import (
    api_error,
    json_body,
    log_security_event,
    mask_email,
    rate_limit,
    validate,
)

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

REGISTER_SCHEMA = {
    "name": {"required": True, "type": "str", "min_len": 2, "max_len": 120},
    "email": {"required": True, "type": "email", "max_len": 255},
    "password": {"required": True, "type": "str", "min_len": 8, "max_len": 128, "strip": False, "not_blank": True},
}
LOGIN_SCHEMA = {
    "email": {"required": True, "type": "email"},
    "password": {"required": True, "type": "str", "min_len": 1, "strip": False},
}


def _start_session(user):
    session.clear()
    session.permanent = True
    session["_user_id"] = user.id
    session["_role"] = user.role
    session["_login_at"] = utcnow().isoformat()


def current_user():
    uid = session.get("_user_id")
    if not uid:
        return None
    login_at = session.get("_login_at")
    lifetime = current_app.config.get("PERMANENT_SESSION_LIFETIME", timedelta(hours=8))
    if login_at:
        try:
            if utcnow() - datetime.fromisoformat(login_at) > lifetime:
                session.clear()
                return None
        except ValueError:
            session.clear()
            return None
    user = db.session.get(User, uid)
    if not user or not user.is_active:
        session.clear()
        return None
    return user


def login_required(fn):
    @functools.wraps(fn)
    def wrapper(*args, **kwargs):
        if current_user() is None:
            return api_error(401, "authentication_required", "Please sign in to continue.")
        return fn(*args, **kwargs)
    return wrapper


def roles_required(*roles):
    def decorator(fn):
        @functools.wraps(fn)
        def wrapper(*args, **kwargs):
            user = current_user()
            if user is None:
                log_security_event("auth_required_denied", level="warning",
                                   path=request.path, method=request.method,
                                   remote_addr=request.remote_addr or "unknown")
                return api_error(401, "authentication_required", "Please sign in to continue.")
            if user.role not in roles:
                log_security_event("rbac_forbidden", level="warning",
                                   user_id=user.id, role=user.role,
                                   required=",".join(roles), path=request.path, method=request.method)
                return api_error(403, "forbidden", "Your account does not have permission for this action.")
            return fn(*args, **kwargs)
        return wrapper
    return decorator


@auth_bp.post("/register")
@rate_limit(10, 60, "register")
def register():
    data = validate(json_body(), REGISTER_SCHEMA)
    if db.session.query(User).filter(User.email == data["email"]).first():
        log_security_event("register_conflict", level="info", email=mask_email(data["email"]))
        return api_error(409, "email_taken", "An account with that email already exists.",
                         fields={"email": "This email is already registered."})
    user = User(name=data["name"], email=data["email"], role="customer", is_active=True)
    user.set_password(data["password"])
    db.session.add(user)
    db.session.commit()
    _start_session(user)
    log_security_event("register_success", user_id=user.id, role=user.role)
    return jsonify_user(user), 201


@auth_bp.post("/login")
@rate_limit(5, 60, "login")
def login():
    data = validate(json_body(), LOGIN_SCHEMA)
    user = db.session.query(User).filter(User.email == data["email"]).first()
    if not user or not user.check_password(data["password"]):
        log_security_event("login_failed", level="warning",
                           email=mask_email(data["email"]),
                           remote_addr=request.remote_addr or "unknown")
        return api_error(401, "invalid_credentials", "Invalid email or password.")
    if not user.is_active:
        log_security_event("login_disabled_account", level="warning", user_id=user.id)
        return api_error(403, "account_disabled", "This account is inactive. Contact an administrator.")
    _start_session(user)
    log_security_event("login_success", user_id=user.id, role=user.role)
    return jsonify_user(user)


@auth_bp.post("/logout")
def logout():
    uid = session.get("_user_id")
    session.clear()
    session.modified = True
    if uid:
        log_security_event("logout", user_id=uid)
    return {"ok": True, "message": "Signed out."}


@auth_bp.get("/me")
def me():
    user = current_user()
    if user is None:
        return api_error(401, "authentication_required", "Not signed in.")
    return jsonify_user(user)


@auth_bp.get("/session")
def session_status():
    """Non-error session probe used during anonymous page boot."""
    user = current_user()
    return {"user": user.to_dict() if user else None,
            "csrf_token": generate_csrf() if user else None}


def jsonify_user(user):
    return {"user": user.to_dict(), "csrf_token": generate_csrf()}
