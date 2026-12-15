#!/usr/bin/env python3
"""Fast repository checks that need no installed packages and no network.

They turn rules that would otherwise live only in documents into something
that fails loudly. Run before every commit and in CI:

    python tools/check_repo.py                  run every check
    python tools/check_repo.py --update-baseline  accept today's inline script/style count as the ceiling

Checks
  secrets    no instance/ data, key, certificate or backup bundle is tracked, and no
             private key or token-looking string sits in a tracked text file.   FAILS
  csp        no template gains an inline <script> or style="" (strict Content Security
             Policy). Templates that already have some are held at their current count
             in tools/csp_baseline.json; the number can only go down.           FAILS
  state      ai-dev/STATE.md exists and is not older than the newest code change by
             more than 30 days (the next session starts from it).                WARNS
  pins       requirement lines that are not pinned with ==, so the offline server
             may get versions that were never tested.                            WARNS
  ci         a workflow exists in .github/workflows at the repository root, the
             only place GitHub runs them from.                                   WARNS
"""
import json
import os
import re
import subprocess
import sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASELINE = os.path.join(REPO, "tools", "csp_baseline.json")
TEXT_EXT = {".py", ".md", ".txt", ".json", ".html", ".js", ".css", ".bat", ".ps1", ".sh", ".yml", ".yaml",
            ".ini", ".cfg", ".toml", ".env", ".csv", ".xml"}
SECRET_FILES = re.compile(r"(^|/)instance/|\.(pem|key|pfx|p12|otbk)$|(^|/)(\.env|sso_key\.txt|secret_key\.txt|"
                          r"encryption_key\.txt|secret_keys\.json)$", re.I)
SECRET_TEXT = [
    ("private key", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----")),
    ("AWS access key", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("GitHub token", re.compile(r"\bgh[pousr]_[A-Za-z0-9]{36,}\b")),
    ("API key", re.compile(r"\bsk-(?:ant-)?[A-Za-z0-9_\-]{32,}\b")),
    ("Telegram bot token", re.compile(r"\b\d{8,10}:AA[A-Za-z0-9_\-]{33}\b")),
]
# Folders that hold generated or third-party pages (published demo site, vendored libraries, built bundles).
SKIP_DIRS = ("/vendor/", "/node_modules/", "/dist/", "/machine-source/", "/wheels/")
INLINE_SCRIPT = re.compile(r"<script(?![^>]*\bsrc=)(?![^>]*type=[\"']application/(?:ld\+)?json)[^>]*>\s*\S", re.I)
INLINE_STYLE = re.compile(r"\sstyle\s*=\s*[\"']", re.I)


def tracked():
    try:
        out = subprocess.run(["git", "-C", REPO, "ls-files"], capture_output=True, text=True, timeout=60)
        if out.returncode == 0 and out.stdout.strip():
            return out.stdout.split("\n")[:-1]
    except Exception:
        pass
    files = []
    for root, dirs, names in os.walk(REPO):
        dirs[:] = [d for d in dirs if d not in (".git", ".venv", "__pycache__", "node_modules")]
        files += [os.path.relpath(os.path.join(root, n), REPO).replace(os.sep, "/") for n in names]
    return files


def check_secrets(files):
    bad = [f"tracked secret-type file: {f}" for f in files if SECRET_FILES.search(f)]
    for f in files:
        if os.path.splitext(f)[1].lower() not in TEXT_EXT or any(d in "/" + f for d in SKIP_DIRS):
            continue
        path = os.path.join(REPO, f)
        try:
            if os.path.getsize(path) > 2_000_000:
                continue
            text = open(path, encoding="utf-8", errors="ignore").read()
        except OSError:
            continue
        if "/tests/" in "/" + f or f.startswith("tools/check_repo"):
            continue                      # tests generate throwaway keys and fixtures
        for label, rx in SECRET_TEXT:
            if rx.search(text):
                bad.append(f"{label} pattern in {f}")
    return bad


def csp_counts(files):
    counts = {}
    for f in files:
        if "templates/" not in f or not f.endswith(".html"):
            continue
        if any(d in "/" + f for d in SKIP_DIRS):
            continue
        try:
            text = open(os.path.join(REPO, f), encoding="utf-8", errors="ignore").read()
        except OSError:
            continue
        n = len(INLINE_SCRIPT.findall(text)) + len(INLINE_STYLE.findall(text))
        if n:
            counts[f] = n
    return counts


def check_csp(files, update):
    now = csp_counts(files)
    if update or not os.path.exists(BASELINE):
        with open(BASELINE, "w", encoding="utf-8") as fh:
            json.dump(now, fh, indent=1, sort_keys=True)
        return [], f"baseline written: {sum(now.values())} inline items in {len(now)} older templates"
    base = json.load(open(BASELINE, encoding="utf-8"))
    bad = [f"{f}: {n} inline script/style items (allowed {base.get(f, 0)})"
           for f, n in sorted(now.items()) if n > base.get(f, 0)]
    better = sum(base.values()) - sum(now.get(f, 0) for f in base)
    note = f"{sum(now.values())} inline items remain in {len(now)} older templates"
    if better > 0 and not bad:
        note += f"; {better} fewer than the baseline, run --update-baseline to lock that in"
    return bad, note


def check_state():
    path = os.path.join(REPO, "ai-dev", "STATE.md")
    if not os.path.exists(path):
        return "ai-dev/STATE.md is missing: copy it from the starter and fill it in"
    try:
        out = subprocess.run(["git", "-C", REPO, "log", "-1", "--format=%ct", "--", "ai-dev/STATE.md"],
                             capture_output=True, text=True, timeout=30).stdout.strip()
        code = subprocess.run(["git", "-C", REPO, "log", "-1", "--format=%ct", "--", ".", ":!ai-dev"],
                              capture_output=True, text=True, timeout=30).stdout.strip()
        if out and code and int(code) - int(out) > 30 * 86400:
            return "ai-dev/STATE.md was last changed over 30 days before the code: update it"
    except Exception:
        pass
    return ""


def check_pins(files):
    loose = {}
    for f in files:
        name = os.path.basename(f)
        if not (name.startswith("requirements") and name.endswith(".txt")) or "/docs/" in f or "lock" in name:
            continue
        for line in open(os.path.join(REPO, f), encoding="utf-8", errors="ignore"):
            line = line.split("#")[0].strip()
            if line and not line.startswith("-") and "==" not in line:
                loose.setdefault(f, []).append(line.split(";")[0].strip())
    return loose


def main():
    update = "--update-baseline" in sys.argv
    files = tracked()
    failed = False

    def report(name, bad, note=""):
        nonlocal failed
        if bad:
            failed = True
            print(f"FAIL  {name}")
            for b in bad[:40]:
                print("        " + b)
        else:
            print(f"ok    {name}" + (f"  ({note})" if note else ""))

    report("secrets", check_secrets(files), f"{len(files)} tracked files scanned")
    bad, note = check_csp(files, update)
    report("csp", bad, note)
    stale = check_state()
    print(("warn  state  (" + stale + ")") if stale else "ok    state")

    loose = check_pins(files)
    if loose:
        print(f"warn  pins  ({sum(len(v) for v in loose.values())} unpinned requirement lines in {len(loose)} files)")
        for f, lines in sorted(loose.items()):
            print(f"        {f}: {', '.join(lines[:8])}{' ...' if len(lines) > 8 else ''}")
    else:
        print("ok    pins")

    wf = os.path.join(REPO, ".github", "workflows")
    if os.path.isdir(wf) and any(n.endswith((".yml", ".yaml")) for n in os.listdir(wf)):
        print("ok    ci")
    else:
        nested = [f for f in files if "/.github/workflows/" in "/" + f and not f.startswith(".github/")]
        print("warn  ci  (no workflow in .github/workflows at the repository root"
              + (f"; GitHub ignores the nested {nested[0]}" if nested else "") + ")")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
