# Handover

Newest first. Template: `handover-entry.md`.

## 2026-12-15 - v1.0.0
Objective: turn the AOO planner page into a web app with its own login: admins upload and edit, members only view.
Tier: complex (new app) with a high-risk first slice; plan approved by the owner 2026-12-15 (one shared member password, own admin accounts).
Changed: sign-in page (member password, admin account), planner page served from the server, Sign-in settings, History (restore, backup, restore from file), Activity.
Files: app/ (auth, security, planner, admin, importer, plan_model, db), templates/, static/, run.py, manage.py.
Data and config: new SQLite file instance/aoo.db, instance/secret_key; .env from .env.example.
Dependencies: Flask==3.1.3, waitress==3.0.2, openpyxl==3.1.5 (same pins as the platform's other services).
Tests: `1 suites: 1 pass, 0 fail, 0 error, 0 known failure. 54 tests passed.` check_repo all ok. Linux only. Browser run (Chrome, Playwright): admin import + rally/route/arrow saved, member sees 3 drawings, 390 px no sideways scroll, no console or CSP errors, two-admin conflict dialog works.
Review: reviewer agent, ready after fixes. Fixed: idle timeout kept alive by the 30 s check (now passive, plus a max session age), alliance-wide pause after 60 wrong member passwords, conflict no longer drops edits (keep mine / load theirs, Esc blocked, beforeunload), failed saves retry, version check and insert in one transaction, saved plan returned cleaned, password-change attempts limited. Accepted (low): cookie sessions stay valid after sign-out until idle/max age; anyone who knows an admin username can lock that account for 15 min; zip size check trusts declared sizes.
Not verified: Windows; a real HTTPS front end; phones other than a 390 px Chrome viewport.
Open: hosting decision.
Rollback: new app, nothing deployed; do not deploy, or revert the pull request.
Lesson: none yet.
