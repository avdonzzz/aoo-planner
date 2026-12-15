# Instructions for AI coding tools

AOO battle planner: the alliance's Ark of Osiris plan (teams, roles, five marches per player, obelisk orders, map drawings) for Rise of Kingdoms. Admins upload the Excel roster and edit; members sign in with one shared password and only view. Python 3.12, Flask, SQLite (stdlib sqlite3), plain CSS and JavaScript. Developed and tested on Linux; production host not decided yet (members reach it from phones, so it needs an internet-facing HTTPS front end).

## Start of every session
1. Read `ai-dev/STATE.md` (one page: where things stand, what is next).
2. Size the task with `ai-dev/routing.md` and follow that tier. Load nothing the tier does not need.
3. Before touching code, read the rules below and, for sign-in, roles, uploads, exports or settings, `ai-dev/security-baseline.md`.

Read only when the task needs it: `ai-dev/HANDOVER.md` (newest entry, or search for the feature), `ai-dev/design-standard.md` (any screen change), `ai-dev/lessons.md`, `README.md` (install and first admin).

## Commands
- Start for development: `python run.py --dev` (data in `instance/`; first admin: `python manage.py create-admin <name>`)
- `python tools/check_repo.py` - secrets, inline script/style ratchet, pins, state. Must pass.
- `python tools/run_tests.py --changed` - tests for what you touched. `python tools/run_tests.py` before a pull request.
- `python tools/screenshots.py` - desktop and phone screenshots of the pages in `ai-dev/screenshots.json`. Run for any screen change.

## Rules that do not bend
- Never read, print or commit secrets: `<instance/>`, `.env`, keys, certificates, backups.
- No new outbound network dependency. No new package without the owner's agreement; if agreed, pin it with `==`.
- Authorisation is checked on the server for every page, export and API. CSRF on every POST.
- No inline `<script>` and no `style=""` in templates.
- Do not weaken a control, or edit or skip a test, to make something pass. Do not change existing settings as a side effect.
- Work on a branch and open a pull request. Never push to `main`. Never touch the production server.
- Stop and ask before: sign-in or permission changes, data migrations, deleting data, anything in the high-risk tier.
- Two roles only: `admin` (own account) and `viewer` (the shared member password). Every route that changes anything uses `@admin_required`; `tests/test_permissions.py` walks the URL map and must stay green.
- The plan is one JSON document cleaned by `app/plan_model.py:clean_plan` on every save. New plan fields go there first, with limits.
- Uploaded Excel files are read in memory and never stored (`app/importer.py`).
- The map art and drawing tools live in `static/js/planner.js`; team colours are set through `data-tc` and CSSOM, never `style=""`.

## Done means
`check_repo` and the relevant tests were run and their real output is reported ("Linux only" when so; never claim Windows results). A screen change has screenshots. `ai-dev/HANDOVER.md` (template `ai-dev/handover-entry.md`) and `ai-dev/STATE.md` are updated. Anything not done or not verified is listed.
