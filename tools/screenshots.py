#!/usr/bin/env python3
"""Screenshots of an app's key pages at desktop and phone width, so a screen change is approved as a picture.

Starts the app with demo data, signs in if needed, opens each page listed in ai-dev/screenshots.json at
1440 px and 390 px, and saves full-page PNGs plus an index.html to look through. CI runs it on every pull
request that touches templates, CSS or JavaScript and attaches the folder to the run.

    python tools/screenshots.py                     uses ai-dev/screenshots.json, writes shots/
    python tools/screenshots.py --out shots-before  e.g. before and after a change
    python tools/screenshots.py --base http://127.0.0.1:5000   an app you already started (no start command)

ai-dev/screenshots.json:
    {
      "start": "python run.py",               command that starts the app (run from "cwd")
      "cwd": ".",                             folder to run it in, relative to the repository
      "url": "http://127.0.0.1:5000",         where it answers once started
      "env": {"APP_DATA_DIR": "{tmp}"},       extra environment; {tmp} = a fresh empty folder
      "login": {"path": "/login", "user_field": "username", "password_field": "password",
                "user": "admin", "password_env": "SHOT_PASSWORD"},   optional
      "pages": [{"name": "dashboard", "path": "/"}, {"name": "settings", "path": "/settings"}]
    }

Also reported per page: HTTP status, console errors, resources that fail to load, horizontal scroll at phone width. Exit code 1 when a
page fails to load, shows a console error or a resource fails to load, so a broken screen fails the check.
Horizontal scroll at phone width is reported as "warn" and does not fail it. Needs: pip install playwright,
then python -m playwright install chromium.
"""
import argparse
import html
import json
import os
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WIDTHS = {"desktop": (1440, 900), "phone": (390, 844)}


def wait_for(url, seconds=60):
    end = time.time() + seconds
    while time.time() < end:
        try:
            urllib.request.urlopen(url, timeout=3)
            return True
        except urllib.error.HTTPError:
            return True             # it answers, even if with 302/401/404
        except Exception:
            time.sleep(0.5)
    return False


def in_use(url):
    host, _, port = url.split("//", 1)[1].split("/", 1)[0].partition(":")
    with socket.socket() as sock:
        sock.settimeout(1)
        return sock.connect_ex((host, int(port or 80))) == 0


def stop(proc):
    """Stops the start command and everything it started (a shell wrapper alone would leave the app running)."""
    try:
        if os.name == "nt":
            subprocess.run(["taskkill", "/T", "/F", "/PID", str(proc.pid)], capture_output=True)
        else:
            os.killpg(proc.pid, signal.SIGTERM)
        proc.wait(10)
    except Exception:
        try:
            os.killpg(proc.pid, signal.SIGKILL) if os.name != "nt" else proc.kill()
        except Exception:
            pass


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--config", default=os.path.join(REPO, "ai-dev", "screenshots.json"))
    ap.add_argument("--out", default=os.path.join(REPO, "shots"))
    ap.add_argument("--base", help="URL of an app that is already running")
    a = ap.parse_args()
    cfg = json.load(open(a.config, encoding="utf-8"))
    base = (a.base or cfg["url"]).rstrip("/")

    from playwright.sync_api import sync_playwright   # imported late so --help works without it

    proc, tmp = None, tempfile.mkdtemp(prefix="shots_")
    if not a.base:
        if in_use(base):
            print(f"Something is already answering at {base}. Stop it first (or pass --base to use it as it is).")
            return 1
        env = dict(os.environ)
        for k, v in (cfg.get("env") or {}).items():
            env[k] = str(v).replace("{tmp}", tmp)
        log = open(os.path.join(tmp, "server.log"), "w")
        group = {"creationflags": subprocess.CREATE_NEW_PROCESS_GROUP} if os.name == "nt" else {"start_new_session": True}
        proc = subprocess.Popen(cfg["start"], shell=True, cwd=os.path.join(REPO, cfg.get("cwd", ".")),
                                env=env, stdout=log, stderr=subprocess.STDOUT, **group)
        if not wait_for(base):
            stop(proc)
            print("The app did not answer at " + base + ". Server output:\n" + open(log.name).read()[-3000:])
            return 1

    shutil.rmtree(a.out, ignore_errors=True)
    os.makedirs(a.out)
    rows, failed = [], False
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            for label, (w, h) in WIDTHS.items():
                ctx = browser.new_context(viewport={"width": w, "height": h})
                page = ctx.new_page()
                errors = []
                page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: errors.append(str(e)))
                # a script, stylesheet or image on the page that fails to load is a broken screen too
                page.on("response", lambda r: errors.append(f"{r.status} {r.url}")
                        if r.status >= 400 and r.request.resource_type != "document" else None)
                page.on("requestfailed", lambda r: errors.append(f"failed {r.url}"))
                login = cfg.get("login")
                if login:
                    page.goto(base + login["path"])
                    page.fill(f"[name='{login['user_field']}']", login["user"])
                    page.fill(f"[name='{login['password_field']}']", os.environ.get(login.get("password_env", ""), ""))
                    page.locator(f"[name='{login['password_field']}']").press("Enter")
                    page.wait_for_load_state("networkidle")
                    if page.url.rstrip("/").endswith(login["path"].rstrip("/")):
                        raise SystemExit(f"Sign-in as '{login['user']}' did not work (still on {login['path']}). "
                                         f"Check the {login.get('password_env')} variable or secret.")
                for pg in cfg["pages"]:
                    errors.clear()
                    resp = page.goto(base + pg["path"], wait_until="networkidle")
                    status = resp.status if resp else 0
                    name = f"{pg['name']}-{label}.png"
                    page.screenshot(path=os.path.join(a.out, name), full_page=True)
                    overflow = page.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
                    bad = status >= 400 or bool(errors) or (label == "phone" and overflow)
                    failed |= status >= 400 or bool(errors)
                    rows.append((pg["name"], label, pg["path"], status, errors[:3], overflow, name))
                    hard = status >= 400 or bool(errors)
                    print(f"  {'FAIL' if hard else 'warn' if bad else 'ok  '} {label:7} {pg['path']:30} HTTP {status}"
                          + (f"  errors: {errors[0][:120]}" if errors else "")
                          + ("  horizontal scroll" if label == "phone" and overflow else ""))
                ctx.close()
            browser.close()
    finally:
        if proc:
            stop(proc)
        shutil.rmtree(tmp, ignore_errors=True)

    cells = "".join(
        f"<tr><td>{html.escape(n)}<br><small>{html.escape(pth)} · {lab} · HTTP {st}"
        f"{' · horizontal scroll' if lab == 'phone' and ov else ''}"
        f"{'<br>' + html.escape('; '.join(er)) if er else ''}</small></td>"
        f"<td><a href='{f}'><img src='{f}' width='{360 if lab == 'desktop' else 180}'></a></td></tr>"
        for n, lab, pth, st, er, ov, f in rows)
    with open(os.path.join(a.out, "index.html"), "w", encoding="utf-8") as fh:
        fh.write("<!doctype html><meta charset='utf-8'><title>Screenshots</title>"
                 "<body style='font-family:sans-serif'><table cellpadding='8'>" + cells + "</table>")
    print(f"\n{len(rows)} screenshots in {a.out} (open index.html).")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
