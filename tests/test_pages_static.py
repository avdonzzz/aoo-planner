"""The GitHub Pages version (docs/): no inline script or style, a strict CSP, and no outside hosts but GitHub's API."""
import json
import os
import re

DOCS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "docs")


def read(name):
    with open(os.path.join(DOCS, name), encoding="utf-8") as fh:
        return fh.read()


def test_page_has_no_inline_script_or_style():
    html = read("index.html")
    assert not re.search(r"<script(?![^>]*\bsrc=)[^>]*>", html)
    assert not re.search(r"\sstyle\s*=", html)
    assert "<style" not in html


def test_page_has_strict_csp():
    html = read("index.html")
    m = re.search(r'http-equiv="Content-Security-Policy" content="([^"]+)"', html)
    assert m, "no CSP meta tag"
    csp = m.group(1)
    assert "script-src 'self'" in csp and "style-src 'self'" in csp
    assert "unsafe" not in csp
    assert re.search(r"connect-src 'self' https://api\.github\.com;", csp)


def test_only_github_api_is_contacted():
    for name in ("index.html", "js/store.js", "js/unlock.js", "js/planner.js", "js/xlsx-lite.js"):
        hosts = set(re.findall(r"https?://([a-z0-9.-]+)", read(name)))
        assert hosts <= {"api.github.com", "schemas.openxmlformats.org", "www.w3.org"}, (name, hosts)


def test_scripts_do_not_write_style_attributes_in_markup():
    js = read("js/planner.js")
    assert not re.search(r"style=\\?\"", js)


def test_config_points_at_the_plan_file():
    cfg = json.loads(read("config.json"))
    assert cfg["path"] == "docs/" + cfg["file"]
    assert set(cfg) >= {"owner", "repo", "branch", "path", "file"}


def test_plan_is_only_ever_written_encrypted():
    store = read("js/store.js")
    planner = read("js/planner.js")
    assert "AES-GCM" in store and "PBKDF2" in store and "iterations: iter" in store
    assert "AOOStore.encrypt(" in planner          # publish goes through encrypt
    assert "AOOStore.publish(AOO.token,file" in planner
