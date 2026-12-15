# Release checklist

The `app-release` skill walks this list. Do not tick a line you did not carry out; paste the evidence.

Before building
- [ ] On a release branch, pull request open, CI green (Linux) and the Windows job read.
- [ ] `python tools/check_repo.py` passes. `python tools/run_tests.py`: no fail, no error.
- [ ] Reviews required by the tier are done. Screen changes approved from screenshots.

Records
- [ ] Version number raised; release notes or CHANGELOG entry.
- [ ] `ai-dev/HANDOVER.md` entry with real test output and rollback steps. `ai-dev/STATE.md` rewritten.
- [ ] Requirements changed? Pinned with `==`; new wheels added to the offline bundle.

Build and prove
- [ ] Package built; it holds no secrets, no data folder, no `.env`.
- [ ] Upgrade test from the previous version, and the way back.
- [ ] On the release machine: `python tools/check_wheels.py` reports 0 missing.
- [ ] SHA-256 of the package recorded.

On the Windows server (owner)
- [ ] Backup taken; its restore known to work.
- [ ] Install, then `powershell -ExecutionPolicy Bypass -File tools\smoke_test.ps1`.
- [ ] Its last line pasted into the handover entry ("Verified on Windows: ...").
