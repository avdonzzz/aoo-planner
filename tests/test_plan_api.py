"""Saving and loading the plan: versions, conflicts, cleaning and history."""
import copy
import io
import json

from conftest import SAMPLE_PLAN


def put(c, plan, base):
    return c.put("/api/plan", json={"base_version": base, "plan": plan}, headers={"X-CSRF-Token": c.csrf})


def test_empty_until_first_save(member):
    assert member.get("/api/plan").get_json() == {"version": 0, "plan": None}


def test_admin_saves_and_member_sees_it(app, admin):
    r = put(admin, SAMPLE_PLAN, 0)
    assert r.status_code == 200 and r.get_json()["version"] == 1
    m = app.test_client()
    from conftest import login_member
    login_member(m)
    got = m.get("/api/plan").get_json()
    assert got["version"] == 1
    assert got["plan"]["players"][0]["marches"] == ["Rally lead SA", "Fast grab", "Inside", "Outside", "Outside"]
    assert got["plan"]["marks"][1]["pts"][2] == [500.0, 600.0]
    assert m.get("/api/plan/version").get_json() == {"version": 1}


def test_stale_save_is_refused(admin):
    assert put(admin, SAMPLE_PLAN, 0).status_code == 200
    r = put(admin, SAMPLE_PLAN, 0)
    assert r.status_code == 409 and r.get_json()["version"] == 1


def test_unknown_fields_are_dropped_and_text_capped(admin):
    p = copy.deepcopy(SAMPLE_PLAN)
    p["evil"] = "x"
    p["players"][0]["name"] = "A" * 500
    p["players"][0]["script"] = "<script>"
    p["players"][0]["marches"] = ["m"] * 9
    put(admin, p, 0)
    got = admin.get("/api/plan").get_json()["plan"]
    assert "evil" not in got and "script" not in got["players"][0]
    assert len(got["players"][0]["name"]) == 80
    assert len(got["players"][0]["marches"]) == 5


def test_bad_map_drawing_is_refused(admin):
    p = copy.deepcopy(SAMPLE_PLAN)
    p["marks"].append({"t": "mark", "kind": "bomb", "x": 1, "y": 1})
    assert put(admin, p, 0).status_code == 400
    p["marks"][-1] = {"t": "arrow", "pts": [[1, 2]]}
    assert put(admin, p, 0).status_code == 400
    p["marks"][-1] = {"t": "mark", "kind": "rally", "x": 1e9, "y": 1}
    assert put(admin, p, 0).status_code == 400


def test_too_many_players_is_refused(admin):
    p = copy.deepcopy(SAMPLE_PLAN)
    p["players"] = [dict(SAMPLE_PLAN["players"][0], id=f"p{i}") for i in range(201)]
    assert put(admin, p, 0).status_code == 400


def test_fewer_than_thirty_players_is_fine(admin):
    p = copy.deepcopy(SAMPLE_PLAN)
    p["players"] = [dict(SAMPLE_PLAN["players"][0], id=f"p{i}") for i in range(12)]
    assert put(admin, p, 0).status_code == 200


def test_history_restore_and_backup(admin):
    put(admin, SAMPLE_PLAN, 0)
    p2 = copy.deepcopy(SAMPLE_PLAN)
    p2["players"] = []
    put(admin, p2, 1)
    r = admin.post("/admin/history/1/restore", data={"_csrf": admin.csrf})
    assert r.status_code == 302
    got = admin.get("/api/plan").get_json()
    assert got["version"] == 3 and len(got["plan"]["players"]) == 1
    b = admin.get("/admin/backup")
    assert b.status_code == 200 and "attachment" in b.headers["Content-Disposition"]
    doc = json.loads(b.data)
    doc["plan"]["players"][0]["name"] = "Restored"
    r = admin.post("/admin/restore", data={"_csrf": admin.csrf,
                                           "file": (io.BytesIO(json.dumps(doc).encode()), "b.json")},
                   content_type="multipart/form-data")
    assert r.status_code == 302
    assert admin.get("/api/plan").get_json()["plan"]["players"][0]["name"] == "Restored"


def test_restore_rejects_garbage(admin):
    r = admin.post("/admin/restore", data={"_csrf": admin.csrf, "file": (io.BytesIO(b"not json"), "b.json")},
                   content_type="multipart/form-data", follow_redirects=True)
    assert b"not a plan backup" in r.data
    assert admin.get("/api/plan").get_json()["version"] == 0


def test_save_returns_the_cleaned_plan(admin):
    p = copy.deepcopy(SAMPLE_PLAN)
    p["players"][0]["marches"][0] = "x" * 300
    r = put(admin, p, 0)
    assert len(r.get_json()["plan"]["players"][0]["marches"][0]) == 120


def test_boolean_base_version_is_not_a_number(admin):
    assert put(admin, SAMPLE_PLAN, False).status_code == 409


def test_two_saves_at_once_give_one_win_and_one_conflict(app):
    """Two admins save on the same version at the same moment: one wins, the other gets 409, never 500."""
    import threading
    from conftest import login_admin, page_csrf
    clients = []
    for _ in range(2):
        c = app.test_client()
        login_admin(c)
        c.csrf = page_csrf(c)
        clients.append(c)
    codes = []
    barrier = threading.Barrier(2)

    def go(c):
        barrier.wait()
        codes.append(put(c, SAMPLE_PLAN, 0).status_code)
    ts = [threading.Thread(target=go, args=(c,)) for c in clients]
    [t.start() for t in ts]
    [t.join() for t in ts]
    assert sorted(codes) == [200, 409]
