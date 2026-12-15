"""Command-line admin tasks. The first admin is created here, never from a web page.

    python manage.py create-admin <username>      create an admin, or reset its password and unlock it
    python manage.py set-member-password          set the shared password members sign in with
    python manage.py admins                       list admin accounts
"""
import getpass
import os
import sys

import run  # noqa: F401  (loads .env)
from app import create_app
from app.db import connect, now_iso
from werkzeug.security import generate_password_hash


def ask_password(label):
    from app.security import password_problems
    app = create_app()
    with app.app_context():
        while True:
            pw = getpass.getpass(f"{label}: ")
            if pw != getpass.getpass("Type it again: "):
                print("They do not match.")
                continue
            problems = password_problems(pw)
            if problems:
                print("Needs " + ", ".join(problems) + ".")
                continue
            return pw


def main(argv):
    app = create_app()
    con = connect(app.config["DB_PATH"])
    if len(argv) >= 2 and argv[0] == "create-admin":
        username = argv[1].strip()
        pw = ask_password(f"Password for {username}")
        row = con.execute("SELECT id FROM admin WHERE username = ?", (username,)).fetchone()
        if row:
            con.execute("UPDATE admin SET pw_hash = ?, active = 1, must_change = 0 WHERE id = ?",
                        (generate_password_hash(pw), row["id"]))
            con.execute("DELETE FROM login_failure WHERE key = ?", ("admin:" + username.lower(),))
            what = "password reset and account unlocked"
        else:
            con.execute("INSERT INTO admin (username, pw_hash, active, must_change, created_at) VALUES (?, ?, 1, 0, ?)",
                        (username, generate_password_hash(pw), now_iso()))
            what = "created"
        con.execute("INSERT INTO audit (at, who, action, detail, ip) VALUES (?, 'manage.py', ?, ?, 'console')",
                    (now_iso(), "admin_cli", f"{username} {what}"))
        con.commit()
        print(f"Admin {username}: {what}.")
    elif argv[:1] == ["set-member-password"]:
        pw = ask_password("Member password")
        ver = con.execute("SELECT value FROM setting WHERE key = 'viewer_version'").fetchone()
        for k, v in (("viewer_pw_hash", generate_password_hash(pw)),
                     ("viewer_version", str(int(ver["value"]) + 1 if ver else 1)), ("viewer_changed_at", now_iso())):
            con.execute("INSERT INTO setting (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                        (k, v))
        con.execute("INSERT INTO audit (at, who, action, detail, ip) VALUES (?, 'manage.py', 'member_password_set', '', 'console')",
                    (now_iso(),))
        con.commit()
        print("Member password set.")
    elif argv[:1] == ["admins"]:
        for r in con.execute("SELECT username, active, last_login FROM admin ORDER BY username"):
            print(f"{r['username']:<30} {'active' if r['active'] else 'disabled':<9} last sign-in {r['last_login'] or '-'}")
    else:
        print(__doc__)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
