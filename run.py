"""Start the AOO battle planner.

    python run.py          serve with Waitress (Windows and Linux); host and port from .env
    python run.py --dev    Flask debug server on 127.0.0.1 (development only)
"""
import os
import sys

BASE = os.path.dirname(os.path.abspath(__file__))


def _load_env(path):
    """Reads KEY=VALUE lines from .env without an extra package."""
    if not os.path.exists(path):
        return
    for line in open(path, encoding="utf-8"):
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


_load_env(os.path.join(BASE, ".env"))

try:
    from app import create_app
except ImportError:
    sys.exit("\nThe app's packages are not installed in this Python.\n"
             "  python -m venv .venv, activate it, then: pip install -r requirements.txt\n"
             "  (offline: pip install --no-index --find-links=wheels -r requirements.txt)\n")

app = create_app()

if __name__ == "__main__":
    host, port = app.config["HOST"], app.config["PORT"]
    if "--dev" in sys.argv:
        app.run(host="127.0.0.1", port=port, debug=True)
    else:
        from waitress import serve
        print(f"{app.config['APP_NAME']} {app.config['VERSION']} is running. Open http://{'localhost' if host in ('0.0.0.0', '127.0.0.1') else host}:{port}")
        if app.config["BEHIND_PROXY"] and host not in ("127.0.0.1", "localhost", "::1"):
            print("  WARNING: APP_BEHIND_PROXY=true but the app listens on a public address. Anyone reaching it"
                  " directly can fake their address and dodge the sign-in lock. Set APP_HOST=127.0.0.1.")
        if app.config["SESSION_COOKIE_SECURE"]:
            print("  APP_HTTPS=true: sign-in works only through HTTPS.")
        serve(app, host=host, port=port, threads=8, ident="aoo",
              max_request_body_size=app.config["MAX_CONTENT_LENGTH"])
