"""Sign-in: members with the shared alliance password, admins with their own account."""
from flask import Blueprint, current_app, flash, g, redirect, render_template, request, url_for
from werkzeug.security import check_password_hash, generate_password_hash

from .db import get_db, get_setting, now_iso
from .security import (ADMIN, VIEWER, audit, clear_failures, locked_for, password_problems, record_failure,
                       start_session)

bp = Blueprint("auth", __name__)

GENERIC = "That password is not right."
GENERIC_ADMIN = "Wrong username or password."


def _ip():
    return (request.remote_addr or "?")[:64]


def _locked_message(seconds):
    mins = seconds // 60 + 1
    return f"Too many wrong tries. Try again in {mins} minute{'s' if mins != 1 else ''}."


@bp.route("/login", methods=["GET", "POST"])
def login():
    if g.get("role"):
        return redirect(url_for("planner.home"))
    if request.args.get("stale"):
        flash("The sign-in form had expired. Please try again.", "error")
    if g.get("expired"):
        flash("You were signed out after a period without activity.", "info")
    member_open = bool(get_setting("viewer_pw_hash"))
    if request.method == "POST":
        mode = request.form.get("mode")
        password = request.form.get("member_password" if mode == "member" else "password", "")[:200]
        ip_key = "ip:" + _ip()
        con = get_db()
        if locked_for(ip_key):
            flash(_locked_message(locked_for(ip_key)), "error")
            audit("login_blocked", f"{mode} from locked address")
            con.commit()
            return render_template("login.html", member_open=member_open, mode=mode), 429

        if mode == "member":
            if locked_for("member:all"):
                g.who = "member"
                audit("login_blocked", "member sign-in paused after many wrong passwords")
                con.commit()
                flash("Member sign-in is paused after many wrong passwords. Try again later, or ask your admin.",
                      "error")
                return render_template("login.html", member_open=member_open, mode=mode), 429
            stored = get_setting("viewer_pw_hash")
            if stored and check_password_hash(stored, password):
                clear_failures(ip_key)
                start_session(VIEWER)
                g.who = "member"
                audit("login", "member")
                con.commit()
                return redirect(url_for("planner.home"))
            record_failure(ip_key)
            if record_failure("member:all", current_app.config["MEMBER_GLOBAL_FAILURES"]):
                audit("member_signin_paused", "too many wrong member passwords from all addresses")
            g.who = "member"
            audit("login_failed", "member")
            con.commit()
            flash(GENERIC if stored else "Member sign-in is not open yet. Ask your admin.", "error")
            return render_template("login.html", member_open=member_open, mode="member"), 401

        if mode == "admin":
            username = request.form.get("username", "").strip()[:60]
            acct_key = "admin:" + username.lower()
            if locked_for(acct_key):
                g.who = username or "-"
                audit("login_blocked", "admin account locked")
                con.commit()
                flash(_locked_message(locked_for(acct_key)), "error")
                return render_template("login.html", member_open=member_open, mode="admin", username=username), 429
            row = con.execute("SELECT * FROM admin WHERE username = ?", (username,)).fetchone()
            if row and row["active"] and check_password_hash(row["pw_hash"], password):
                clear_failures(ip_key, acct_key)
                start_session(ADMIN, row)
                g.who = row["username"]
                con.execute("UPDATE admin SET last_login = ? WHERE id = ?", (now_iso(), row["id"]))
                audit("login", "admin")
                con.commit()
                if row["must_change"]:
                    return redirect(url_for("auth.change_password"))
                return redirect(url_for("planner.home"))
            if not row:   # same work as a real check, so timing does not tell which usernames exist
                check_password_hash(current_app.config["DUMMY_HASH"], password)
            record_failure(ip_key)
            record_failure(acct_key)
            g.who = username or "-"
            audit("login_failed", "admin" + ("" if row else " (no such account)") +
                  ("" if not row or row["active"] else " (disabled)"))
            con.commit()
            flash(GENERIC_ADMIN, "error")
            return render_template("login.html", member_open=member_open, mode="admin", username=username), 401
        return redirect(url_for("auth.login"))
    return render_template("login.html", member_open=member_open, mode=request.args.get("as", "member"))


@bp.route("/logout", methods=["POST"])
def logout():
    from flask import session
    if g.get("role"):
        audit("logout", g.role)
        get_db().commit()
    session.clear()
    return redirect(url_for("auth.login"))


@bp.route("/account/password", methods=["GET", "POST"])
def change_password():
    if g.get("role") != ADMIN:
        return redirect(url_for("auth.login"))
    row = g.admin
    errors = []
    if request.method == "POST":
        current = request.form.get("current", "")
        new = request.form.get("new", "")
        confirm = request.form.get("confirm", "")
        pw_key = f"pwchange:{row['id']}"
        if locked_for(pw_key):
            errors.append(_locked_message(locked_for(pw_key)))
        elif not check_password_hash(row["pw_hash"], current):
            errors.append("Your current password is not right.")
            record_failure(pw_key, current_app.config["PWCHANGE_FAILURES"])
            audit("password_change_failed", "wrong current password")
            get_db().commit()
        elif new != confirm:
            errors.append("The two new passwords do not match.")
        elif new == current:
            errors.append("Pick a password you have not used here before.")
        else:
            problems = password_problems(new, row["username"])
            if problems:
                errors.append("The new password needs " + ", ".join(problems) + ".")
        if not errors:
            con = get_db()
            clear_failures(pw_key)
            con.execute("UPDATE admin SET pw_hash = ?, must_change = 0 WHERE id = ?",
                        (generate_password_hash(new), row["id"]))
            audit("password_changed", "own password")
            con.commit()
            fresh = con.execute("SELECT * FROM admin WHERE id = ?", (row["id"],)).fetchone()
            start_session(ADMIN, fresh)       # this session stays signed in; others with the old password end
            flash("Your password is changed.", "ok")
            return redirect(url_for("planner.home"))
    return render_template("change_password.html", errors=errors, forced=bool(row["must_change"]))
