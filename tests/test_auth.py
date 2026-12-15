"""Sign-in: members with the shared password, admins with their own account, throttling and sessions."""
import time

from conftest import ADMIN_PW, MEMBER_PW, csrf_of, login_admin, login_member


def test_signed_out_visitor_is_sent_to_sign_in(client):
    for path in ("/", "/admin/", "/admin/history", "/admin/audit"):
        r = client.get(path)
        assert r.status_code == 302 and r.headers["Location"].startswith("/login"), path
    assert client.get("/api/plan").status_code == 401


def test_member_signs_in_with_shared_password(client):
    r = login_member(client)
    assert r.status_code == 302
    assert client.get("/").status_code == 200
    assert b'data-role="viewer"' in client.get("/").data


def test_member_wrong_password_is_refused(client):
    r = login_member(client, "wrong-password-1")
    assert r.status_code == 401
    assert b"That password is not right." in r.data
    assert client.get("/").status_code == 302


def test_admin_wrong_password_and_unknown_user_get_the_same_message(client):
    a = login_admin(client, "boss", "nope-nope-1")
    b = login_admin(client, "nobody", "nope-nope-1")
    assert a.status_code == b.status_code == 401
    assert b"Wrong username or password." in a.data and b"Wrong username or password." in b.data


def test_login_without_csrf_is_refused(client):
    r = client.post("/login", data={"mode": "member", "member_password": MEMBER_PW})
    assert r.status_code == 302 and "stale" in r.headers["Location"]
    assert client.get("/").status_code == 302


def test_address_is_locked_after_five_failures(client):
    for _ in range(5):
        login_member(client, "wrong-password-1")
    r = login_member(client)            # right password, but the address is locked
    assert r.status_code == 429
    assert client.get("/").status_code == 302


def test_admin_account_is_locked_after_five_failures_from_any_address(app):
    for i in range(5):
        c = app.test_client()
        c.environ_base["REMOTE_ADDR"] = f"10.0.0.{i}"
        login_admin(c, "boss", "nope-nope-1")
    c = app.test_client()
    c.environ_base["REMOTE_ADDR"] = "10.0.0.99"
    assert login_admin(c).status_code == 429


def test_changing_member_password_signs_members_out(app, admin):
    member = app.test_client()
    login_member(member)
    assert member.get("/").status_code == 200
    r = admin.post("/admin/member-password", data={"_csrf": admin.csrf, "new": "New-alliance-77",
                                                   "confirm": "New-alliance-77"})
    assert r.status_code == 302
    assert member.get("/").status_code == 302          # old session ended
    assert login_member(app.test_client(), MEMBER_PW).status_code == 401
    assert login_member(app.test_client(), "New-alliance-77").status_code == 302


def test_sign_out_every_member(app, admin):
    member = app.test_client()
    login_member(member)
    admin.post("/admin/member-signout", data={"_csrf": admin.csrf})
    assert member.get("/").status_code == 302


def test_member_idle_timeout(app, client):
    login_member(client)
    with client.session_transaction() as s:
        s["seen"] = time.time() - app.config["VIEWER_IDLE_MINUTES"] * 60 - 5
    assert client.get("/").status_code == 302


def test_admin_idle_timeout(app, admin):
    with admin.session_transaction() as s:
        s["seen"] = time.time() - app.config["ADMIN_IDLE_MINUTES"] * 60 - 5
    assert admin.get("/admin/").status_code == 302


def test_logout_needs_post_and_ends_session(admin):
    assert admin.get("/logout").status_code == 405
    admin.post("/logout", data={"_csrf": admin.csrf})
    assert admin.get("/").status_code == 302


def test_new_admin_must_set_own_password(app, admin):
    r = admin.post("/admin/admins", data={"_csrf": admin.csrf, "username": "helper"})
    html = r.get_data(as_text=True)
    import re
    pw = re.search(r'<p class="mono big">([^<]+)</p>', html).group(1)
    c = app.test_client()
    r = login_admin(c, "helper", pw)
    assert r.headers["Location"] == "/account/password"
    assert c.get("/").headers["Location"] == "/account/password"       # nothing else until it is changed
    tok = csrf_of(c, "/account/password")
    assert c.put("/api/plan", json={}, headers={"X-CSRF-Token": tok}).status_code == 403
    r = c.post("/account/password", data={"_csrf": tok, "current": pw, "new": "Strong-own-55", "confirm": "Strong-own-55"})
    assert r.status_code == 302 and r.headers["Location"] == "/"
    assert c.get("/").status_code == 200


def test_disabled_admin_is_signed_out(app, admin):
    admin.post("/admin/admins", data={"_csrf": admin.csrf, "username": "helper"})
    import re
    from app.db import connect
    from werkzeug.security import generate_password_hash
    con = connect(app.config["DB_PATH"])
    con.execute("UPDATE admin SET pw_hash = ?, must_change = 0 WHERE username = 'helper'",
                (generate_password_hash("Helper-own-55"),))
    con.commit()
    hid = con.execute("SELECT id FROM admin WHERE username = 'helper'").fetchone()[0]
    con.close()
    other = app.test_client()
    login_admin(other, "helper", "Helper-own-55")
    assert other.get("/admin/").status_code == 200
    admin.post(f"/admin/admins/{hid}/active", data={"_csrf": admin.csrf})
    assert other.get("/admin/").status_code == 302
    assert login_admin(app.test_client(), "helper", "Helper-own-55").status_code == 401


def test_last_admin_cannot_disable_self(app, admin):
    from app.db import connect
    con = connect(app.config["DB_PATH"])
    bid = con.execute("SELECT id FROM admin WHERE username = 'boss'").fetchone()[0]
    con.close()
    admin.post(f"/admin/admins/{bid}/active", data={"_csrf": admin.csrf})
    assert admin.get("/admin/").status_code == 200


def test_session_cookie_flags(client):
    r = login_member(client)
    cookie = r.headers.get("Set-Cookie", "")
    assert "aoo_session=" in cookie and "HttpOnly" in cookie and "SameSite=Lax" in cookie


def test_password_rules(admin):
    r = admin.post("/admin/member-password", data={"_csrf": admin.csrf, "new": "short", "confirm": "short"})
    assert r.status_code == 302
    assert login_member(admin.application.test_client(), "short").status_code == 401


def test_audit_records_sign_ins(app, admin):
    login_member(app.test_client(), "wrong-password-1")
    html = admin.get("/admin/audit").get_data(as_text=True)
    assert "login failed" in html and "login" in html


def test_background_check_does_not_keep_session_alive(app, member):
    with member.session_transaction() as s:
        s["seen"] = time.time() - app.config["VIEWER_IDLE_MINUTES"] * 60 + 30
        before = s["seen"]
    assert member.get("/api/plan/version").status_code == 200
    with member.session_transaction() as s:
        assert s["seen"] == before


def test_session_has_a_maximum_age(app, admin):
    with admin.session_transaction() as s:
        s["born"] = time.time() - app.config["ADMIN_MAX_HOURS"] * 3600 - 5
    assert admin.get("/admin/").status_code == 302


def test_member_sign_in_pauses_after_many_wrong_passwords_from_many_addresses(app):
    app.config["MEMBER_GLOBAL_FAILURES"] = 8
    for i in range(8):
        c = app.test_client()
        c.environ_base["REMOTE_ADDR"] = f"10.1.0.{i}"
        login_member(c, "wrong-password-1")
    c = app.test_client()
    c.environ_base["REMOTE_ADDR"] = "10.1.9.9"
    assert login_member(c).status_code == 429


def test_password_change_is_locked_after_wrong_current_passwords(admin):
    for _ in range(5):
        admin.post("/account/password", data={"_csrf": admin.csrf, "current": "nope-nope-1",
                                              "new": "Strong-own-55", "confirm": "Strong-own-55"})
    r = admin.post("/account/password", data={"_csrf": admin.csrf, "current": ADMIN_PW,
                                              "new": "Strong-own-55", "confirm": "Strong-own-55"})
    assert r.status_code == 200 and b"Too many wrong tries" in r.data


def test_account_changes_are_in_the_audit_log(app, admin):
    import re
    from app.db import connect
    admin.post("/admin/admins", data={"_csrf": admin.csrf, "username": "helper"})
    con = connect(app.config["DB_PATH"])
    hid = con.execute("SELECT id FROM admin WHERE username = 'helper'").fetchone()[0]
    con.close()
    admin.post(f"/admin/admins/{hid}/reset", data={"_csrf": admin.csrf})
    admin.post(f"/admin/admins/{hid}/active", data={"_csrf": admin.csrf})
    admin.post("/admin/member-password", data={"_csrf": admin.csrf, "new": "New-alliance-77", "confirm": "New-alliance-77"})
    con = connect(app.config["DB_PATH"])
    rows = {(r["who"], r["action"], r["detail"]) for r in con.execute("SELECT who, action, detail FROM audit")}
    con.close()
    for action in ("admin_created", "admin_password_reset", "admin_disabled"):
        assert ("boss", action, "helper") in rows, action
    assert any(a == "member_password_set" and w == "boss" for w, a, _ in rows)
