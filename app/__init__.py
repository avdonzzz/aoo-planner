"""AOO battle planner: Flask application factory."""
import logging
import os
import secrets
from datetime import timedelta

from flask import Flask, g, redirect, render_template, request, url_for
from werkzeug.middleware.proxy_fix import ProxyFix
from werkzeug.security import generate_password_hash

__version__ = "1.0.0"

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OPEN_ENDPOINTS = {"auth.login", "static", "health"}


def _env_bool(name, default=False):
    return os.environ.get(name, str(default)).strip().lower() in ("1", "true", "yes", "on")


def _load_secret(data_dir):
    path = os.path.join(data_dir, "secret_key")
    if os.path.exists(path):
        with open(path, encoding="utf-8") as fh:
            return fh.read().strip()
    key = secrets.token_hex(32)
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(key)
    try:
        os.chmod(path, 0o600)
    except OSError:
        pass
    return key


def create_app(overrides=None):
    data_dir = (overrides or {}).get("DATA_DIR") or os.environ.get("APP_DATA_DIR") or os.path.join(BASE_DIR, "instance")
    os.makedirs(data_dir, exist_ok=True)
    app = Flask(__name__, instance_path=data_dir,
                template_folder=os.path.join(BASE_DIR, "templates"),
                static_folder=os.path.join(BASE_DIR, "static"))
    https = _env_bool("APP_HTTPS")
    app.config.update(
        APP_NAME="AOO battle planner",
        VERSION=__version__,
        DATA_DIR=data_dir,
        DB_PATH=os.path.join(data_dir, "aoo.db"),
        HOST=os.environ.get("APP_HOST", "127.0.0.1"),
        PORT=int(os.environ.get("APP_PORT", "5010")),
        BEHIND_PROXY=_env_bool("APP_BEHIND_PROXY"),
        SESSION_COOKIE_NAME="aoo_session",
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        SESSION_COOKIE_SECURE=https,
        PERMANENT_SESSION_LIFETIME=timedelta(days=7),
        ADMIN_IDLE_MINUTES=120,
        VIEWER_IDLE_MINUTES=720,
        ADMIN_MAX_HOURS=12,              # a session ends after this long even if it is in use
        VIEWER_MAX_HOURS=7 * 24,
        MEMBER_GLOBAL_FAILURES=60,       # wrong member passwords from all addresses within the window
        PWCHANGE_FAILURES=5,
        PASSWORD_MIN_LENGTH=10,
        LOCK_AFTER_FAILURES=5,
        LOCK_WINDOW_MINUTES=15,
        LOCK_MINUTES=15,
        MAX_UPLOAD_BYTES=2 * 1024 * 1024,
        MAX_CONTENT_LENGTH=3 * 1024 * 1024,
        DUMMY_HASH=generate_password_hash(secrets.token_hex(8)),
    )
    if overrides:
        app.config.update(overrides)
    app.config["SECRET_KEY"] = app.config.get("SECRET_KEY") or _load_secret(data_dir)

    if app.config["BEHIND_PROXY"]:
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

    from .db import close_db, init_db
    init_db(app.config["DB_PATH"])
    app.teardown_appcontext(close_db)

    from . import admin, auth, planner
    from .security import ADMIN, csrf_protect, csrf_token, load_identity
    app.register_blueprint(auth.bp)
    app.register_blueprint(planner.bp)
    app.register_blueprint(admin.bp)

    @app.route("/health")
    def health():
        return {"ok": True, "version": __version__}

    @app.before_request
    def gate():
        if request.endpoint == "static":
            return None
        load_identity()
        blocked = csrf_protect()
        if blocked is not None:
            return blocked
        if request.endpoint in OPEN_ENDPOINTS or request.endpoint is None:
            return None
        if not g.role:
            if request.path.startswith("/api/"):
                return {"error": "Sign in first."}, 401
            return redirect(url_for("auth.login"))
        if g.role == ADMIN and g.admin["must_change"] and request.endpoint not in ("auth.change_password",
                                                                                  "auth.logout"):
            if request.path.startswith("/api/"):
                return {"error": "Set your own password first."}, 403
            return redirect(url_for("auth.change_password"))
        return None

    @app.context_processor
    def inject():
        return {"csrf_token": csrf_token, "role": g.get("role"), "who": g.get("who"),
                "app_version": __version__}

    @app.after_request
    def headers(resp):
        resp.headers.setdefault("X-Content-Type-Options", "nosniff")
        resp.headers.setdefault("X-Frame-Options", "DENY")
        resp.headers.setdefault("Referrer-Policy", "same-origin")
        resp.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        resp.headers.setdefault(
            "Content-Security-Policy",
            "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; object-src 'none'; "
            "base-uri 'self'; form-action 'self'; frame-ancestors 'none'")
        if request.is_secure:
            resp.headers.setdefault("Strict-Transport-Security", "max-age=31536000")
        if request.endpoint != "static":
            resp.headers.setdefault("Cache-Control", "no-store")
        return resp

    @app.errorhandler(400)
    @app.errorhandler(403)
    @app.errorhandler(404)
    @app.errorhandler(413)
    def error_page(e):
        if request.path.startswith("/api/"):
            return {"error": e.description if e.code == 400 else e.name}, e.code
        return render_template("error.html", code=e.code, name=e.name,
                               text=e.description if e.code == 400 else None), e.code

    return app
