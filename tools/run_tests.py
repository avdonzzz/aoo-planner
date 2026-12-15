#!/usr/bin/env python3
"""Every test in the repository with one command and one summary.

Finds two kinds of tests and runs each in its own process:
  pytest suites   every folder named tests/ that has a conftest.py, pytest.ini or test_*.py written for pytest
  script suites   test_*.py files that run on their own and print "N passed, M failed"
                  (listed in tools/test_scripts.txt, one glob per line, e.g. platform/tests/test_*.py)

    python tools/run_tests.py                 everything
    python tools/run_tests.py kb opsctl       only suites whose path contains one of these words
    python tools/run_tests.py --changed       only suites near the files changed against origin/main
    python tools/run_tests.py --json out.json results for the handover entry

Exit code 0 only when nothing failed unexpectedly. A suite named in tools/known_failures.txt is shown as
"known" and does not fail the run; it is still run and shown, so a tolerated failure stays visible.
"""
import argparse
import glob
import json
import os
import re
import subprocess
import sys
import time

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP = {".git", ".venv", "venv", "node_modules", "__pycache__", "instance", "wheels"}
SCRIPT_RESULT = re.compile(r"(\d+) passed, (\d+) failed|PASS (\d+)\s+FAIL (\d+)")


def read_list(name):
    path = os.path.join(REPO, "tools", name)
    if not os.path.exists(path):
        return []
    return [ln.strip() for ln in open(path, encoding="utf-8") if ln.strip() and not ln.startswith("#")]


def find_suites():
    scripts = set()
    for pattern in read_list("test_scripts.txt"):
        scripts.update(os.path.relpath(p, REPO).replace(os.sep, "/") for p in glob.glob(os.path.join(REPO, pattern)))
    script_dirs = {os.path.dirname(s) for s in scripts}
    pytest_dirs = []
    for root, dirs, files in os.walk(REPO):
        dirs[:] = sorted(d for d in dirs if d not in SKIP and not d.startswith("."))
        rel = os.path.relpath(root, REPO).replace(os.sep, "/")
        if os.path.basename(root) == "tests" and rel not in script_dirs and any(
                f == "conftest.py" or (f.startswith("test_") and f.endswith(".py")) for f in files):
            pytest_dirs.append(rel)
    return [("pytest", d) for d in sorted(pytest_dirs)] + [("script", s) for s in sorted(scripts)]


def changed_words(base):
    try:
        out = subprocess.run(["git", "-C", REPO, "diff", "--name-only", base, "--"], capture_output=True, text=True).stdout
        out += subprocess.run(["git", "-C", REPO, "ls-files", "--others", "--exclude-standard"], capture_output=True, text=True).stdout
    except OSError:
        return None
    words = set()
    for path in out.split():
        parts = path.split("/")
        words.update(parts[:-1][:2])                      # the top folders of each changed file
        if os.path.basename(path).startswith("test_"):
            words.add(os.path.splitext(os.path.basename(path))[0])
    return sorted(w for w in words if w and w not in ("tests", "docs", "ai-dev", "tools", ".github"))


def run(kind, target, timeout):
    start = time.time()
    if kind == "pytest":
        cmd, cwd = [sys.executable, "-m", "pytest", "tests", "-q", "-p", "no:cacheprovider"], os.path.join(REPO, os.path.dirname(target) or ".")
    else:
        cmd, cwd = [sys.executable, os.path.join(REPO, target)], os.path.dirname(os.path.join(REPO, target))
    try:
        p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout,
                           env=dict(os.environ, PYTHONDONTWRITEBYTECODE="1"))
        text, code = p.stdout + p.stderr, p.returncode
    except subprocess.TimeoutExpired:
        text, code = "TIMEOUT", 124
    if kind == "pytest":
        passed = int((re.findall(r"(\d+) passed", text) or ["0"])[-1])
        failed = sum(int(n) for n in re.findall(r"(\d+) (?:failed|error)", text))
        status = "pass" if code in (0, 5) else ("fail" if failed else "error")   # 5 = no tests collected
        detail = [ln for ln in text.splitlines() if ln.startswith(("FAILED", "ERROR"))][:5]
    else:
        m = SCRIPT_RESULT.findall(text)
        nums = [int(x) for x in m[-1] if x != ""] if m else [0, 0]
        passed, failed = nums[0], nums[1]
        status = "pass" if code == 0 and m and not failed else ("fail" if failed else "error")
        detail = [ln.strip() for ln in text.splitlines() if ln.lstrip().startswith("FAIL ")][:5]
    if status != "pass" and not detail:
        detail = text.strip().splitlines()[-3:]
    return dict(kind=kind, passed=passed, failed=failed, status=status, seconds=round(time.time() - start, 1),
                detail=detail)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("words", nargs="*")
    ap.add_argument("--changed", action="store_true")
    ap.add_argument("--base", default="origin/main")
    ap.add_argument("--timeout", type=int, default=900)
    ap.add_argument("--json")
    a = ap.parse_args()
    words = list(a.words)
    if a.changed:
        found = changed_words(a.base)
        if found is not None and not found:
            print("Nothing changed against", a.base)
            return 0
        words += found or []
    suites = [(k, t) for k, t in find_suites() if not words or any(w in t for w in words)]
    if not suites:
        print("No test suites found. Add tests/ folders, or list script suites in tools/test_scripts.txt.")
        return 0
    known = {ln.split(" ", 1)[0]: (ln.split(" ", 1) + [""])[1] for ln in read_list("known_failures.txt")}
    results = {}
    for kind, target in suites:
        r = run(kind, target, a.timeout)
        if r["status"] != "pass" and target in known:
            r["status"], r["reason"] = "known", known[target]
        results[target] = r
        print(f"  {r['status']:5} {target:50} {r['passed']:5} passed {r['failed']:4} failed {r['seconds']:7}s", flush=True)
        for d in r["detail"]:
            print("          " + d[:200])
    n = lambda s: sum(1 for r in results.values() if r["status"] == s)
    print(f"\n{len(results)} suites: {n('pass')} pass, {n('fail')} fail, {n('error')} error, {n('known')} known failure. "
          f"{sum(r['passed'] for r in results.values())} tests passed.")
    stale = [t for t in known if t in results and results[t]["status"] == "pass"]
    if stale:
        print("Now passing, remove from tools/known_failures.txt:", ", ".join(stale))
    if a.json:
        json.dump(dict(platform=sys.platform, python=sys.version.split()[0], results=results),
                  open(a.json, "w", encoding="utf-8"), indent=1)
    return 1 if n("fail") or n("error") else 0


if __name__ == "__main__":
    sys.exit(main())
