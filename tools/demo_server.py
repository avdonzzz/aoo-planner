#!/usr/bin/env python3
"""Starts the app on a throwaway data folder with a demo admin and member password, for screenshots and CI.

    APP_DATA_DIR=<empty folder> SHOT_PASSWORD=<password> python tools/demo_server.py

Refuses to run on a data folder that already holds a database, so it can never touch real data."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

data = os.environ.get("APP_DATA_DIR")
if not data:
    sys.exit("Set APP_DATA_DIR to an empty folder.")
if os.path.exists(os.path.join(data, "aoo.db")):
    sys.exit(f"{data} already has a database: demo_server only runs on an empty folder.")
password = os.environ.get("SHOT_PASSWORD") or sys.exit("Set SHOT_PASSWORD for the demo admin.")

from werkzeug.security import generate_password_hash  # noqa: E402

from app import create_app  # noqa: E402
from app.db import connect, now_iso  # noqa: E402

app = create_app()
con = connect(app.config["DB_PATH"])
con.execute("INSERT INTO admin (username, pw_hash, active, must_change, created_at) VALUES ('admin', ?, 1, 0, ?)",
            (generate_password_hash(password), now_iso()))
for k, v in (("viewer_pw_hash", generate_password_hash(password)), ("viewer_version", "1")):
    con.execute("INSERT INTO setting (key, value) VALUES (?, ?)", (k, v))
con.commit()
con.close()

from waitress import serve  # noqa: E402

serve(app, host="127.0.0.1", port=app.config["PORT"], threads=4)
