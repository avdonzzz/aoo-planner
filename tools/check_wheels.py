#!/usr/bin/env python3
"""Check that the offline wheels folder holds the exact version of every pinned requirement.

The server installs with `pip install --no-index --find-links wheels`. A requirement pinned to a version the
folder does not have stops a fresh offline install. start_all.py checks names only; this checks versions.
Run it on the release machine, where the wheels folder exists, before building the update:

    python tools/check_wheels.py                    uses wheels/ at the repository root
    python tools/check_wheels.py D:\\build\\wheels    another folder

Exit code 1 when a pinned version is missing. Read-only: it changes nothing.

Limits: it ignores environment markers, so a requirement pinned per Python version (matplotlib) needs every
listed version in the folder; run it on the full release set, not on a folder unpacked for one Python. It
matches on name and version only, not on the Python or platform tag of the wheel.
"""
import os
import re
import sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def norm(name):
    return re.sub(r"[-_.]+", "-", name).lower()


def main():
    folder = sys.argv[1] if len(sys.argv) > 1 else os.path.join(REPO, "wheels")
    if not os.path.isdir(folder):
        print(f"No wheels folder at {folder}. Run this on the release machine.")
        return 2
    have = {}
    for f in os.listdir(folder):
        if f.endswith(".whl"):
            parts = f.split("-")
            have.setdefault(norm(parts[0]), set()).add(parts[1])
    missing, checked = [], 0
    reqs = []
    for root, dirs, files in os.walk(REPO):
        dirs[:] = [d for d in dirs if d not in (".git", ".venv", "venv", "wheels", "node_modules")]
        reqs += [os.path.join(root, f) for f in files if f.startswith("requirements") and f.endswith(".txt") and "dev" not in f]
    for req in sorted(reqs):
        d = os.path.relpath(os.path.dirname(req), REPO)
        for line in open(req, encoding="utf-8"):
            code = line.split("#")[0].split(";")[0].strip()
            m = re.match(r"([A-Za-z0-9][A-Za-z0-9._-]*)\s*==\s*([^\s,]+)$", code)
            if not m:
                continue
            checked += 1
            name, ver = norm(m.group(1)), m.group(2)
            if ver not in have.get(name, set()):
                found = ", ".join(sorted(have.get(name, []))) or "none"
                missing.append(f"{os.path.relpath(req, REPO)}: {m.group(1)}=={ver} (wheels folder has: {found})")
    for line in missing:
        print("MISSING  " + line)
    print(f"{checked} pinned requirements checked against {folder}: {len(missing)} missing.")
    return 1 if missing else 0


if __name__ == "__main__":
    sys.exit(main())
