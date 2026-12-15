"""Admin pages: admin accounts, the shared member password, plan history, backup and the audit log."""
import json
import re
import secrets

from flask import Blueprint, Response, abort, current_app, flash, g, redirect, render_template, request, url_for
from werkzeug.security import generate_password_hash

from .db import get_db, get_setting, now_iso, set_setting
from .plan_model import PlanError, clean_plan
from .planner import current_plan, save_plan
from .security import admin_required, audit, password_problems, viewer_version

bp = Blueprint("admin", __name__, url_prefix="/admin")
USERNAME_RE = re.compile(r"^[A-Za-z0-9._-]{3,40}$")


def temp_password():
    return "-".join(secrets.token_urlsafe(4) for _ in range(3)) + "A1"


@bp.route("/")
@admin_required
def accounts():
    admins = get_db().execute("SELECT id, username, active, must_change, created_at, last_login FROM admin "
                              "ORDER BY username").fetchall()
    return render_template("admin/accounts.html", admins=admins, member_open=bool(get_setting("viewer_pw_hash")),
                           member_changed=get_setting("viewer_changed_at"), shown=None)


@bp.route("/admins", methods=["POST"])
@admin_required
def create_admin():
    username = request.form.get("username", "").strip()
    if not USERNAME_RE.match(username):
        flash("A username has 3 to 40 letters, digits, dots, dashes or underscores.", "error")
        return redirect(url_for("admin.accounts"))
    con = get_db()
    if con.execute("SELECT 1 FROM admin WHERE username = ?", (username,)).fetchone():
        flash("That username is taken.", "error")
        return redirect(url_for("admin.accounts"))
    pw = temp_password()
    con.execute("INSERT INTO admin (username, pw_hash, active, must_change, created_at) VALUES (?, ?, 1, 1, ?)",
                (username, generate_password_hash(pw), now_iso()))
    audit("admin_created", username)
    con.commit()
    return _show_once(f"Admin {username} created.", username, pw)


def _show_once(msg, username, pw):
    admins = get_db().execute("SELECT id, username, active, must_change, created_at, last_login FROM admin "
                              "ORDER BY username").fetchall()
    flash(msg, "ok")
    return render_template("admin/accounts.html", admins=admins, member_open=bool(get_setting("viewer_pw_hash")),
                           member_changed=get_setting("viewer_changed_at"),
                           shown={"username": username, "password": pw})


def _target(aid):
    row = get_db().execute("SELECT * FROM admin WHERE id = ?", (aid,)).fetchone()
    if not row:
        abort(404)
    return row


@bp.route("/admins/<int:aid>/active", methods=["POST"])
@admin_required
def toggle_admin(aid):
    row = _target(aid)
    con = get_db()
    turn_on = not row["active"]
    if not turn_on:
        if row["id"] == g.admin["id"]:
            flash("You cannot disable your own account.", "error")
            return redirect(url_for("admin.accounts"))
        others = con.execute("SELECT COUNT(*) FROM admin WHERE active = 1 AND id != ?", (aid,)).fetchone()[0]
        if others == 0:
            flash("At least one admin must stay active.", "error")
            return redirect(url_for("admin.accounts"))
    con.execute("UPDATE admin SET active = ? WHERE id = ?", (1 if turn_on else 0, aid))
    audit("admin_enabled" if turn_on else "admin_disabled", row["username"])
    con.commit()
    flash(f"{row['username']} is {'active again' if turn_on else 'disabled and signed out'}.", "ok")
    return redirect(url_for("admin.accounts"))


@bp.route("/admins/<int:aid>/reset", methods=["POST"])
@admin_required
def reset_admin(aid):
    row = _target(aid)
    if row["id"] == g.admin["id"]:
        return redirect(url_for("auth.change_password"))
    pw = temp_password()
    con = get_db()
    con.execute("UPDATE admin SET pw_hash = ?, must_change = 1 WHERE id = ?", (generate_password_hash(pw), aid))
    con.execute("DELETE FROM login_failure WHERE key = ?", ("admin:" + row["username"].lower(),))
    audit("admin_password_reset", row["username"])
    con.commit()
    return _show_once(f"New temporary password for {row['username']}.", row["username"], pw)


@bp.route("/member-password", methods=["POST"])
@admin_required
def member_password():
    new = request.form.get("new", "")
    confirm = request.form.get("confirm", "")
    if new != confirm:
        flash("The two passwords do not match.", "error")
        return redirect(url_for("admin.accounts"))
    problems = password_problems(new)
    if problems:
        flash("The member password needs " + ", ".join(problems) + ".", "error")
        return redirect(url_for("admin.accounts"))
    set_setting("viewer_pw_hash", generate_password_hash(new))
    set_setting("viewer_version", str(int(viewer_version()) + 1))       # members signed in with the old one are signed out
    set_setting("viewer_changed_at", now_iso())
    audit("member_password_set")
    get_db().commit()
    flash("Member password saved. Members signed in with the old password are signed out.", "ok")
    return redirect(url_for("admin.accounts"))


@bp.route("/member-signout", methods=["POST"])
@admin_required
def member_signout():
    set_setting("viewer_version", str(int(viewer_version()) + 1))
    audit("members_signed_out")
    get_db().commit()
    flash("Every member is signed out. They sign in again with the same password.", "ok")
    return redirect(url_for("admin.accounts"))


@bp.route("/history")
@admin_required
def history():
    rows = get_db().execute("SELECT version, saved_by, saved_at, note, length(body) AS size FROM plan_version "
                            "ORDER BY version DESC").fetchall()
    return render_template("admin/history.html", rows=rows)


@bp.route("/history/<int:version>/restore", methods=["POST"])
@admin_required
def restore_version(version):
    row = get_db().execute("SELECT body FROM plan_version WHERE version = ?", (version,)).fetchone()
    if not row:
        abort(404)
    new = save_plan(clean_plan(json.loads(row["body"])), f"restored version {version}")
    audit("plan_restored", f"version {version} as {new}")
    get_db().commit()
    flash(f"Version {version} is the live plan again (saved as version {new}).", "ok")
    return redirect(url_for("admin.history"))


@bp.route("/backup")
@admin_required
def backup():
    row = current_plan()
    if not row:
        flash("There is no saved plan to download yet.", "error")
        return redirect(url_for("admin.history"))
    audit("plan_downloaded", f"version {row['version']}")
    get_db().commit()
    body = json.dumps({"app": "aoo-planner", "version": row["version"], "saved_at": row["saved_at"],
                       "plan": json.loads(row["body"])}, ensure_ascii=False, indent=1)
    return Response(body, mimetype="application/json",
                    headers={"Content-Disposition": f"attachment; filename=aoo-plan-v{row['version']}.json"})


@bp.route("/restore", methods=["POST"])
@admin_required
def restore_file():
    f = request.files.get("file")
    data = f.read(current_app.config["MAX_UPLOAD_BYTES"] + 1) if f else b""
    if not data or len(data) > current_app.config["MAX_UPLOAD_BYTES"]:
        flash("Pick a plan backup file (.json) under 2 MB.", "error")
        return redirect(url_for("admin.history"))
    try:
        doc = json.loads(data.decode("utf-8"))
        plan = clean_plan(doc.get("plan") if isinstance(doc, dict) and "plan" in doc else doc)
    except (ValueError, UnicodeDecodeError, PlanError) as e:
        flash(f"That file is not a plan backup ({e}).", "error")
        return redirect(url_for("admin.history"))
    new = save_plan(plan, "restored from file")
    audit("plan_restored", f"from file as version {new}")
    get_db().commit()
    flash(f"Backup restored as version {new}: {len(plan['players'])} players.", "ok")
    return redirect(url_for("admin.history"))


@bp.route("/audit")
@admin_required
def audit_log():
    rows = get_db().execute("SELECT * FROM audit ORDER BY id DESC LIMIT 300").fetchall()
    return render_template("admin/audit.html", rows=rows)
