"""Validation, rate limiting and consistent API error handling."""
import csv
import functools
import io
import logging
import re
import threading
import time
from datetime import date

from flask import Response, current_app, has_app_context, jsonify, request

EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
_LOCK = threading.Lock()
_BUCKETS = {}
_BUCKET_CLEANUP_THRESHOLD = 1000
_CSV_FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")
_REDACT_KEYS = {"password", "password_hash", "secret", "csrf_token", "token", "authorization", "cookie"}
_FALLBACK_LOGGER = logging.getLogger("minibuild.security")


def mask_email(email):
    """Mask email address before writing to security audit logs."""
    text = (email or "").strip()
    if "@" not in text:
        return "***"
    local, domain = text.split("@", 1)
    head = local[0] if local else "*"
    return f"{head}***@{domain}"


def sanitize_log_value(value):
    """Strip CR/LF control characters so log records cannot be forged."""
    return str(value).replace("\r", " ").replace("\n", " ").replace("\x00", "")


def log_security_event(event, level="info", **details):
    """Emit structured, secret-free security telemetry via app logger."""
    logger = current_app.logger if has_app_context() else _FALLBACK_LOGGER
    safe_parts = []
    for key, value in details.items():
        if key.lower() in _REDACT_KEYS:
            safe_parts.append(f"{key}=[REDACTED]")
        else:
            safe_parts.append(f"{key}={sanitize_log_value(value)}")
    msg = f"security_event={sanitize_log_value(event)}" + (" " + " ".join(safe_parts) if safe_parts else "")
    getattr(logger, level, logger.info)(msg)


def csv_safe(value):
    """Neutralize spreadsheet formula injection (CWE-1236) in exported text cells."""
    if value is None:
        return ""
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return value
    text = str(value).replace("\x00", "")
    if text.lstrip().startswith(_CSV_FORMULA_PREFIXES):
        return "'" + text
    return text


def csv_response(headers, rows, filename):
    """Build a formula-safe CSV attachment response with nosniff semantics."""
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\n")
    writer.writerow(headers)
    for row in rows:
        writer.writerow([csv_safe(cell) for cell in row])
    safe_name = re.sub(r"[^A-Za-z0-9._-]+", "-", str(filename)).strip("-") or "export.csv"
    return Response(
        buf.getvalue(),
        mimetype="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{safe_name}"'},
    )


class ValidationError(Exception):
    def __init__(self, message="Please correct the highlighted fields.", fields=None):
        super().__init__(message)
        self.message = message
        self.fields = fields or {}


def api_error(status, code, message, fields=None, headers=None):
    payload = {"error": code, "message": message}
    if fields:
        payload["fields"] = fields
    response = jsonify(payload)
    response.status_code = status
    if headers:
        response.headers.update(headers)
    return response


def json_body():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ValidationError("Expected a JSON object request body.")
    return data


def validate(data, schema):
    """Validate and coerce a JSON object against a compact field schema.

    rules keys: required, type (str|int|float|bool|date|email), min_len, max_len,
    min, max, allowed, strip.
    """
    cleaned, errors = {}, {}
    for field, rules in schema.items():
        value = data.get(field)
        required = rules.get("required", False)
        if value is None or value == "":
            if required:
                errors[field] = "This field is required."
            elif "default" in rules:
                cleaned[field] = rules["default"]
            continue
        expected = rules.get("type", "str")
        if expected == "email":
            expected = "str"
            rules = {**rules, "email": True, "min_len": max(rules.get("min_len", 0), 3)}
        try:
            if expected == "str":
                if not isinstance(value, str):
                    raise ValueError("Must be text.")
                if "\x00" in value:
                    raise ValueError("Contains invalid control characters.")
                value = value.strip() if rules.get("strip", True) else value
                if rules.get("not_blank") and not value.strip():
                    raise ValueError("Cannot be blank spaces.")
                if len(value) < rules.get("min_len", 0):
                    raise ValueError(f"Must be at least {rules['min_len']} characters.")
                if len(value) > rules.get("max_len", 500):
                    raise ValueError(f"Must be at most {rules['max_len']} characters.")
                if rules.get("email") and not EMAIL_RE.match(value):
                    raise ValueError("Enter a valid email address.")
                if rules.get("email"):
                    value = value.lower()
            elif expected == "int":
                if isinstance(value, bool) or not isinstance(value, int):
                    raise ValueError("Must be a whole number.")
                if "min" in rules and value < rules["min"]:
                    raise ValueError(f"Must be at least {rules['min']}.")
                if "max" in rules and value > rules["max"]:
                    raise ValueError(f"Must be at most {rules['max']}.")
            elif expected == "float":
                if isinstance(value, bool) or not isinstance(value, (int, float)):
                    raise ValueError("Must be a number.")
                value = float(value)
                if "min" in rules and value < rules["min"]:
                    raise ValueError(f"Must be at least {rules['min']}.")
                if "max" in rules and value > rules["max"]:
                    raise ValueError(f"Must be at most {rules['max']}.")
            elif expected == "bool":
                if not isinstance(value, bool):
                    raise ValueError("Must be true or false.")
            elif expected == "date":
                if not isinstance(value, str):
                    raise ValueError("Must be a YYYY-MM-DD date.")
                value = date.fromisoformat(value).isoformat()
            elif expected == "list":
                if not isinstance(value, list):
                    raise ValueError("Must be a list.")
                if "min_len" in rules and len(value) < rules["min_len"]:
                    raise ValueError(f"Must contain at least {rules['min_len']} items.")
                if "max_len" in rules and len(value) > rules["max_len"]:
                    raise ValueError(f"Must contain at most {rules['max_len']} items.")
            if "allowed" in rules and value not in rules["allowed"]:
                raise ValueError("Select one of the available options.")
            cleaned[field] = value
        except ValueError as exc:
            errors[field] = str(exc)
    if errors:
        raise ValidationError(fields=errors)
    return cleaned


def rate_limit(max_requests, window, key_prefix="limit"):
    """Simple in-memory sliding-window limiter with stale-bucket pruning."""
    def decorator(fn):
        @functools.wraps(fn)
        def wrapper(*args, **kwargs):
            now = time.monotonic()
            key = (key_prefix, request.remote_addr or "unknown")
            with _LOCK:
                if len(_BUCKETS) >= _BUCKET_CLEANUP_THRESHOLD:
                    stale = [k for k, stamps in _BUCKETS.items() if not stamps or now - stamps[-1] >= max(window, 3600)]
                    for k in stale:
                        del _BUCKETS[k]
                hits = [t for t in _BUCKETS.get(key, []) if now - t < window]
                if len(hits) >= max_requests:
                    retry = max(1, int(window - (now - hits[0])))
                    log_security_event("rate_limit_exceeded", level="warning", limiter=key_prefix,
                                       remote_addr=request.remote_addr or "unknown", path=request.path)
                    return api_error(429, "rate_limited", "Too many attempts. Please try again shortly.",
                                     headers={"Retry-After": str(retry)})
                hits.append(now)
                _BUCKETS[key] = hits
            return fn(*args, **kwargs)
        return wrapper
    return decorator
