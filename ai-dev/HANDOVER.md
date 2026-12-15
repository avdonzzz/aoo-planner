# Handover

Newest first. Template: `handover-entry.md`.

## 2026-12-15 - v1.0.0
Objective: turn the AOO planner page into a web app with its own login: admins upload and edit, members only view.
Tier: complex (new app) with a high-risk first slice; plan approved by the owner 2026-12-15 (one shared member password, own admin accounts).
Changed: sign-in page (member password, admin account), planner page served from the server, Sign-in settings, History (restore, backup, restore from file), Activity.
Files: app/ (auth, security, planner, admin, importer, plan_model, db), templates/, static/, run.py, manage.py.
Data and config: new SQLite file instance/aoo.db, instance/secret_key; .env from .env.example.
Dependencies: Flask==3.1.3, waitress==3.0.2, openpyxl==3.1.5 (same pins as the platform's other services).
Tests: see the pull request for the real run (Linux only).
Review: see the pull request.
Not verified: Windows; a real HTTPS front end; phones other than a 390 px Chrome viewport.
Open: hosting decision.
Rollback: new app, nothing deployed; do not deploy, or revert the pull request.
Lesson: none yet.
