"""Every change is refused for members: walks the whole URL map so a new route cannot be forgotten."""
import re

import pytest

READ_FOR_ALL = {"planner.home", "planner.get_plan", "planner.plan_version", "health", "static", "auth.login",
                "auth.change_password"}       # change_password redirects members away; checked below


def _url(rule):
    return re.sub(r"<(?:int:)?[^>]+>", "1", rule.rule)


def admin_routes(app):
    out = []
    for rule in app.url_map.iter_rules():
        if rule.endpoint in READ_FOR_ALL or rule.endpoint == "auth.logout":
            continue
        for m in sorted(rule.methods - {"HEAD", "OPTIONS"}):
            out.append((rule.endpoint, m, _url(rule)))
    return out


def test_route_list_is_not_empty(app):
    names = {e for e, _, _ in admin_routes(app)}
    assert {"planner.put_plan", "planner.import_excel", "admin.accounts", "admin.create_admin",
            "admin.member_password", "admin.restore_version", "admin.restore_file", "admin.backup",
            "admin.audit_log"} <= names


def test_member_is_refused_everywhere_an_admin_can_act(app, member):
    for endpoint, method, url in admin_routes(app):
        r = member.open(url, method=method, headers={"X-CSRF-Token": member.csrf},
                        data={"_csrf": member.csrf} if method == "POST" else None,
                        json={} if method == "PUT" else None)
        assert r.status_code == 403, f"{method} {url} ({endpoint}) gave {r.status_code} to a member"


def test_member_cannot_reach_change_password(member):
    r = member.get("/account/password")
    assert r.status_code == 302


def test_signed_out_is_refused_everywhere(app, client):
    from conftest import csrf_of
    tok = csrf_of(client)            # a valid token, so the refusal below is the sign-in check, not CSRF
    for endpoint, method, url in admin_routes(app):
        r = client.open(url, method=method, headers={"X-CSRF-Token": tok},
                        data={"_csrf": tok} if method == "POST" else None, json={} if method == "PUT" else None)
        assert r.status_code in (302, 401), f"{method} {url} gave {r.status_code} when signed out"


def test_member_can_read(member):
    assert member.get("/").status_code == 200
    assert member.get("/api/plan").status_code == 200
    assert member.get("/api/plan/version").status_code == 200


def test_member_page_has_no_admin_class(member):
    html = member.get("/").get_data(as_text=True)
    assert "can-edit" not in html


@pytest.mark.parametrize("method", ["PUT", "POST"])
def test_writes_without_csrf_are_refused_for_admin(admin, method):
    url = "/api/plan" if method == "PUT" else "/api/import"
    r = admin.open(url, method=method, json={"base_version": 0, "plan": {}})
    assert r.status_code == 400
