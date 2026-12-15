"""Sign-in state, CSRF, role checks, password rules, sign-in throttling and the audit log."""
import hashlib
import re
import secrets
import time
from functools import wraps

from flask import abort, current_app, g, jsonify, redirect, request, session, url_for

from .db import get_db, get_setting, now_iso

ADMIN = "admin"
VIEWER = "viewer"
PASSIVE_ENDPOINTS = {"planner.plan_version", "static"}


# ------------------------------------------------------------------ audit
def audit(action, detail=""):
    who = g.get("who") or "-"
    get_db().execute("INSERT INTO audit (at, who, action, detail, ip) VALUES (?, ?, ?, ?, ?)",
                     (now_iso(), who, action, str(detail)[:300], (request.remote_addr or "")[:64]))


# ------------------------------------------------------------------ CSRF
def csrf_token():
    tok = session.get("_csrf")
    if not tok:
        tok = secrets.token_urlsafe(32)
        session["_csrf"] = tok
    return tok


def csrf_protect():
    if request.method in ("POST", "PUT", "PATCH", "DELETE"):
        sent = request.form.get("_csrf") or request.headers.get("X-CSRF-Token") or ""
        if not sent or not secrets.compare_digest(sent, session.get("_csrf", "")):
            if request.endpoint == "auth.login":
                return redirect(url_for("auth.login", stale=1))
            if request.path.startswith("/api/"):
                return jsonify(error="Your session expired. Reload the page and try again."), 400
            abort(400, description="Your session expired or the form was out of date. Reload the page and try again.")
    return None


# ------------------------------------------------------------------ who is signed in
def admin_session_version(row):
    """Changes when the admin's password changes or the account is disabled: old sessions stop working."""
    return hashlib.sha256(f"{row['pw_hash']}|{row['active']}".encode()).hexdigest()[:16]


def viewer_version():
    return get_setting("viewer_version", "0")


def load_identity():
    """Sets g.role and g.who from the session, enforcing the idle timeout and session versions."""
    g.role, g.who, g.admin = None, None, None
    role = session.get("role")
    if not role:
        return
    now = time.time()
    idle = current_app.config["ADMIN_IDLE_MINUTES" if role == ADMIN else "VIEWER_IDLE_MINUTES"] * 60
    max_age = current_app.config["ADMIN_MAX_HOURS" if role == ADMIN else "VIEWER_MAX_HOURS"] * 3600
    if now - session.get("seen", 0) > idle or now - session.get("born", 0) > max_age:
        session.clear()
        g.expired = True
        return
    if role == ADMIN:
        row = get_db().execute("SELECT * FROM admin WHERE id = ?", (session.get("uid"),)).fetchone()
        if not row or not row["active"] or session.get("sv") != admin_session_version(row):
            session.clear()
            return
        g.role, g.who, g.admin = ADMIN, row["username"], row
    elif role == VIEWER:
        if session.get("vv") != viewer_version() or not get_setting("viewer_pw_hash"):
            session.clear()
            return
        g.role, g.who = VIEWER, "member"
    else:
        session.clear()
        return
    if request.endpoint not in PASSIVE_ENDPOINTS:      # the page's 30-second check is not activity
        session["seen"] = now


def start_session(role, admin_row=None):
    session.clear()      # a new session on sign-in, so a session id or token set before cannot be reused
    session.permanent = True
    session["role"] = role
    session["seen"] = session["born"] = time.time()
    session["_csrf"] = secrets.token_urlsafe(32)
    if role == ADMIN:
        session["uid"] = admin_row["id"]
        session["sv"] = admin_session_version(admin_row)
    else:
        session["vv"] = viewer_version()


def admin_required(view):
    """Every change goes through here. Viewers get 403, signed-out visitors are sent to sign in."""
    @wraps(view)
    def wrapped(*a, **kw):
        if g.get("role") is None:
            if request.path.startswith("/api/"):
                return jsonify(error="Sign in first."), 401
            return redirect(url_for("auth.login"))
        if g.role != ADMIN:
            if request.path.startswith("/api/"):
                return jsonify(error="Only an admin can change the plan."), 403
            abort(403)
        return view(*a, **kw)
    return wrapped


# ------------------------------------------------------------------ passwords
def password_problems(pw, username=""):
    n = current_app.config["PASSWORD_MIN_LENGTH"]
    problems = []
    if len(pw) < n:
        problems.append(f"at least {n} characters")
    if len(pw) > 200:
        problems.append("at most 200 characters")
    classes = sum(bool(re.search(p, pw)) for p in (r"[a-z]", r"[A-Z]", r"\d", r"[^A-Za-z0-9]"))
    if classes < 2:
        problems.append("at least two of: lowercase, uppercase, digit, symbol")
    if username and username.lower() in pw.lower():
        problems.append("must not contain the username")
    return problems


# ------------------------------------------------------------------ sign-in throttling
def _cfg(name):
    return current_app.config[name]


def locked_for(key):
    """Seconds this key is still locked, or 0."""
    row = get_db().execute("SELECT locked_until FROM login_failure WHERE key = ?", (key,)).fetchone()
    if row and row["locked_until"] and row["locked_until"] > time.time():
        return int(row["locked_until"] - time.time()) + 1
    return 0


def record_failure(key, limit=None):
    con = get_db()
    now = time.time()
    window = _cfg("LOCK_WINDOW_MINUTES") * 60
    row = con.execute("SELECT * FROM login_failure WHERE key = ?", (key,)).fetchone()
    if not row or now - row["first_at"] > window:
        count, first = 1, now
    else:
        count, first = row["count"] + 1, row["first_at"]
    locked = now + _cfg("LOCK_MINUTES") * 60 if count >= (limit or _cfg("LOCK_AFTER_FAILURES")) else None
    con.execute("INSERT INTO login_failure (key, count, first_at, locked_until) VALUES (?, ?, ?, ?) "
                "ON CONFLICT(key) DO UPDATE SET count = excluded.count, first_at = excluded.first_at, "
                "locked_until = excluded.locked_until", (key, count, first, locked))
    return locked is not None


def clear_failures(*keys):
    for k in keys:
        get_db().execute("DELETE FROM login_failure WHERE key = ?", (k,))
