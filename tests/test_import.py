"""Excel roster upload: the real template, and files that must be refused."""
import io
import zipfile

from conftest import FIXTURE


def upload(c, data, name="roster.xlsx"):
    return c.post("/api/import", data={"file": (io.BytesIO(data), name)}, headers={"X-CSRF-Token": c.csrf},
                  content_type="multipart/form-data")


def test_template_is_read_with_marches_and_orders(admin):
    r = upload(admin, open(FIXTURE, "rb").read())
    assert r.status_code == 200, r.get_json()
    d = r.get_json()
    assert d["sheet"] == "Roster"
    for h in ("Name (as shown in mail)", "Call name (short)", "Team", "March 1", "March 5"):
        assert h in d["heads"]
    name = d["heads"].index("Name (as shown in mail)")
    m1 = d["heads"].index("March 1")
    keeche = next(r for r in d["rows"] if "Keeche" in str(r[name]))
    assert keeche[m1] == "Rally lead SA (Infantry)"
    titles = [o["title"] for o in d["orders"]]
    assert "Full T1 Obelisk fast grab" in titles and "Own Obelisk Rally" in titles


def test_upload_is_not_stored(app, admin):
    import os
    before = set(os.listdir(app.config["DATA_DIR"]))
    upload(admin, open(FIXTURE, "rb").read())
    assert set(os.listdir(app.config["DATA_DIR"])) - before <= {"aoo.db-shm", "aoo.db-wal"}


def test_wrong_extension_is_refused(admin):
    assert upload(admin, b"a,b", "roster.csv").status_code == 400


def test_not_a_zip_is_refused(admin):
    r = upload(admin, b"hello world")
    assert r.status_code == 400 and "not an Excel" in r.get_json()["error"]


def test_macro_workbook_is_refused(admin):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("[Content_Types].xml", "<x/>")
        z.writestr("xl/vbaProject.bin", b"\0")
    r = upload(admin, buf.getvalue())
    assert r.status_code == 400 and "macros" in r.get_json()["error"]


def test_zip_bomb_is_refused(admin):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", "<x/>")
        z.writestr("xl/big.xml", b"0" * (31 * 1024 * 1024))
    r = upload(admin, buf.getvalue())
    assert r.status_code == 400 and "too large" in r.get_json()["error"]


def test_oversize_file_is_refused(admin):
    r = upload(admin, b"0" * (2 * 1024 * 1024 + 10))
    assert r.status_code == 400
