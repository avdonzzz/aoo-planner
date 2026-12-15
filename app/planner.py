"""The planner page and its JSON API. Reading needs any sign-in; every change needs an admin."""
import json

from flask import Blueprint, current_app, g, jsonify, render_template, request

from .db import get_db, now_iso
from .importer import ImportError_, read_workbook
from .plan_model import PlanError, clean_plan
from .security import admin_required, audit

bp = Blueprint("planner", __name__)

KEEP_VERSIONS = 100


def current_plan():
    return get_db().execute("SELECT * FROM plan_version ORDER BY version DESC LIMIT 1").fetchone()


def save_plan(plan, note=""):
    con = get_db()
    row = current_plan()
    version = (row["version"] if row else 0) + 1
    body = json.dumps(plan, ensure_ascii=False, separators=(",", ":"))
    con.execute("INSERT INTO plan_version (version, body, saved_by, saved_at, note) VALUES (?, ?, ?, ?, ?)",
                (version, body, g.who, now_iso(), note[:80]))
    con.execute("DELETE FROM plan_version WHERE version <= ?", (version - KEEP_VERSIONS,))
    return version


@bp.route("/")
def home():
    return render_template("planner.html")


@bp.route("/api/plan", methods=["GET"])
def get_plan():
    row = current_plan()
    if not row:
        return jsonify(version=0, plan=None)
    return jsonify(version=row["version"], plan=json.loads(row["body"]), saved_by=row["saved_by"],
                   saved_at=row["saved_at"])


@bp.route("/api/plan/version", methods=["GET"])
def plan_version():
    row = current_plan()
    return jsonify(version=row["version"] if row else 0)


@bp.route("/api/plan", methods=["PUT"])
@admin_required
def put_plan():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(error="The plan could not be read."), 400
    base = data.get("base_version")
    try:
        plan = clean_plan(data.get("plan"))
    except PlanError as e:
        return jsonify(error=f"The plan was not saved: {e}."), 400
    con = get_db()
    if con.in_transaction:
        con.commit()
    con.execute("BEGIN IMMEDIATE")          # the version check and the insert are one step: no two saves win
    try:
        row = current_plan()
        live = row["version"] if row else 0
        if not isinstance(base, int) or isinstance(base, bool) or base != live:
            con.rollback()
            return jsonify(error="Another admin saved a newer plan.", version=live), 409
        version = save_plan(plan, str(data.get("note") or "")[:80])
        audit("plan_saved", f"version {version}, {len(plan['players'])} players, {len(plan['marks'])} drawings")
        con.commit()
    except Exception:
        con.rollback()
        raise
    return jsonify(version=version, saved_at=now_iso(), plan=plan)


@bp.route("/api/import", methods=["POST"])
@admin_required
def import_excel():
    f = request.files.get("file")
    if not f or not f.filename:
        return jsonify(error="Pick an Excel file first."), 400
    if not f.filename.lower().endswith(".xlsx"):
        return jsonify(error="Use an Excel .xlsx file (the AOO template)."), 400
    data = f.read(current_app.config["MAX_UPLOAD_BYTES"] + 1)
    if len(data) > current_app.config["MAX_UPLOAD_BYTES"]:
        return jsonify(error="That file is over 2 MB. The AOO template is about 30 KB."), 400
    try:
        result = read_workbook(data)
    except ImportError_ as e:
        return jsonify(error=str(e)), 400
    audit("excel_read", f"{len(result['rows'])} rows from sheet {result['sheet']}")
    get_db().commit()
    return jsonify(result)
