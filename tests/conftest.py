import os
import re
import sys

import pytest
from werkzeug.security import generate_password_hash

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app import create_app  # noqa: E402
from app.db import connect, now_iso  # noqa: E402

ADMIN_PW = "Admin-pass-123"
MEMBER_PW = "Alliance-pass-9"
FIXTURE = os.path.join(os.path.dirname(__file__), "fixtures", "AOO_Team_Planner.xlsx")


@pytest.fixture
def app(tmp_path):
    app = create_app({"DATA_DIR": str(tmp_path), "SECRET_KEY": "test-secret", "TESTING": True})
    con = connect(app.config["DB_PATH"])
    con.execute("INSERT INTO admin (username, pw_hash, active, must_change, created_at) VALUES (?, ?, 1, 0, ?)",
                ("boss", generate_password_hash(ADMIN_PW), now_iso()))
    for k, v in (("viewer_pw_hash", generate_password_hash(MEMBER_PW)), ("viewer_version", "1")):
        con.execute("INSERT INTO setting (key, value) VALUES (?, ?)", (k, v))
    con.commit()
    con.close()
    return app


@pytest.fixture
def client(app):
    return app.test_client()


def csrf_of(client, path="/login"):
    html = client.get(path).get_data(as_text=True)
    m = re.search(r'name="_csrf" value="([^"]+)"', html) or re.search(r'data-csrf="([^"]+)"', html)
    assert m, f"no CSRF token on {path}"
    return m.group(1)


def login_admin(client, username="boss", password=ADMIN_PW):
    tok = csrf_of(client)
    return client.post("/login", data={"_csrf": tok, "mode": "admin", "username": username, "password": password})


def login_member(client, password=MEMBER_PW):
    tok = csrf_of(client)
    return client.post("/login", data={"_csrf": tok, "mode": "member", "member_password": password})


def page_csrf(client):
    return csrf_of(client, "/")


@pytest.fixture
def admin(client):
    r = login_admin(client)
    assert r.status_code == 302 and r.headers["Location"] == "/"
    client.csrf = page_csrf(client)
    return client


@pytest.fixture
def member(client):
    r = login_member(client)
    assert r.status_code == 302 and r.headers["Location"] == "/"
    client.csrf = page_csrf(client)
    return client


SAMPLE_PLAN = {
    "v": 2, "spawn": "iset", "teams": ["Life", "Desert", "War", "Sky", "Outpost", "Substitute"],
    "players": [{"id": "p1", "name": "Keeche", "call": "Keeche", "team": "Life", "building": "SA",
                 "troop": "Infantry", "job": "Rally", "note": "", "power": 0, "present": True,
                 "marches": ["Rally lead SA", "Fast grab", "Inside", "Outside", "Outside"]}],
    "orders": [{"title": "Fast grab", "lines": ["Team Life - Keeche"]}],
    "marks": [{"t": "mark", "kind": "rally", "x": 100, "y": 200, "color": "War", "label": "Go"},
              {"t": "route", "pts": [[1, 2], [30, 40], [500, 600]], "color": "Sky", "label": ""}],
}
